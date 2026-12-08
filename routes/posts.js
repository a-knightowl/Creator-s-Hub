const express = require('express');
const mongoose = require('mongoose');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const Bookmark = require('../models/Bookmark');
const User = require('../models/User');
const { optionalAuth, requireAuth } = require('../middleware/auth');
const { asyncHandler, escapeRegex } = require('../utils/http');
const { applyXp, changeStat, dailyPostLimit } = require('../utils/progression');

const router = express.Router();
const CATEGORIES = ['Articles', 'Stories', 'Tutorials', 'Ideas'];

function toPostPayload(post, userId, bookmarkedIds = []) {
  const isLiked = Boolean(userId && post.likes?.some((id) => String(id) === String(userId)));
  return {
    ...post,
    likes: undefined,
    likedByMe: isLiked,
    bookmarkedByMe: Boolean(userId && bookmarkedIds.some((id) => String(id) === String(post._id)))
  };
}

router.get('/', optionalAuth, asyncHandler(async (req, res) => {
  const filter = {};
  const search = String(req.query.search || '').trim().slice(0, 80);
  const category = String(req.query.category || 'All');
  const author = String(req.query.author || '');

  if (search) {
    const safeSearch = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: safeSearch }, { content: safeSearch }];
  }
  if (CATEGORIES.includes(category)) filter.category = category;
  if (author && mongoose.isValidObjectId(author)) filter.author = author;

  let sort = { createdAt: -1 };
  if (req.query.sort === 'popular') sort = { likeCount: -1, commentCount: -1, createdAt: -1 };
  if (req.query.sort === 'featured') sort = { isFeatured: -1, featuredAt: -1, createdAt: -1 };

  const posts = await Post.find(filter)
    .sort(sort)
    .limit(40)
    .populate('author', 'username level theme')
    .lean();

  let bookmarkedIds = [];
  if (req.user) {
    const bookmarks = await Bookmark.find({ user: req.user._id, post: { $in: posts.map((post) => post._id) } }).select('post').lean();
    bookmarkedIds = bookmarks.map((item) => item.post);
  }
  res.json({ posts: posts.map((post) => toPostPayload(post, req.user?._id, bookmarkedIds)) });
}));

router.get('/:id', optionalAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid post ID.' });
  const post = await Post.findById(req.params.id).populate('author', 'username level theme bio').lean();
  if (!post) return res.status(404).json({ message: 'Post not found.' });

  const comments = await Comment.find({ post: post._id })
    .sort({ createdAt: 1 })
    .populate('author', 'username level theme')
    .lean();
  let bookmarked = false;
  if (req.user) bookmarked = Boolean(await Bookmark.exists({ user: req.user._id, post: post._id }));
  res.json({
    post: { ...toPostPayload(post, req.user?._id), bookmarkedByMe: bookmarked },
    comments
  });
}));

router.post('/', requireAuth, asyncHandler(async (req, res) => {
  const title = String(req.body.title || '').trim();
  const content = String(req.body.content || '').trim();
  const category = String(req.body.category || '');
  if (title.length < 3 || title.length > 120) return res.status(400).json({ message: 'Title must be between 3 and 120 characters.' });
  if (content.length < 20 || content.length > 12000) return res.status(400).json({ message: 'Post content must be between 20 and 12,000 characters.' });
  if (!CATEGORIES.includes(category)) return res.status(400).json({ message: 'Choose a valid category.' });

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const postsToday = await Post.countDocuments({ author: req.user._id, createdAt: { $gte: startOfDay } });
  const limit = dailyPostLimit(req.user.level);
  if (postsToday >= limit) {
    return res.status(429).json({ message: `Your current level allows ${limit} posts per day. Reach a higher level to unlock a larger publishing limit.` });
  }

  const post = await Post.create({ title, content, category, author: req.user._id });
  await applyXp(req.user._id, 20);
  await changeStat(req.user._id, 'postsPublished', 1);
  const populated = await Post.findById(post._id).populate('author', 'username level theme').lean();
  res.status(201).json({ post: toPostPayload(populated, req.user._id), message: 'Published! You earned 20 XP.' });
}));

router.patch('/:id', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid post ID.' });
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  if (!post.author.equals(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ message: 'You can only edit your own posts.' });

  const updates = {};
  if (req.body.title !== undefined) {
    updates.title = String(req.body.title).trim();
    if (updates.title.length < 3 || updates.title.length > 120) return res.status(400).json({ message: 'Title must be between 3 and 120 characters.' });
  }
  if (req.body.content !== undefined) {
    updates.content = String(req.body.content).trim();
    if (updates.content.length < 20 || updates.content.length > 12000) return res.status(400).json({ message: 'Post content must be between 20 and 12,000 characters.' });
  }
  if (req.body.category !== undefined) {
    updates.category = String(req.body.category);
    if (!CATEGORIES.includes(updates.category)) return res.status(400).json({ message: 'Choose a valid category.' });
  }
  if (!Object.keys(updates).length) return res.status(400).json({ message: 'There are no post changes to save.' });

  Object.assign(post, updates);
  await post.save();
  const populated = await Post.findById(post._id).populate('author', 'username level theme').lean();
  res.json({ post: toPostPayload(populated, req.user._id), message: 'Your changes have been saved.' });
}));

router.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid post ID.' });
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  if (!post.author.equals(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ message: 'You can only delete your own posts.' });

  const comments = await Comment.find({ post: post._id }).lean();
  const bookmarkCount = await Bookmark.countDocuments({ post: post._id });
  const likeCount = post.likes.length;

  // Reverse the XP and live contribution counters attached to this post.
  const ownerXpToReverse = 20 + (likeCount * 2) + (bookmarkCount * 3) + (comments.length * 3) + (post.featuredRewardedAt ? 30 : 0);
  await applyXp(post.author, -ownerXpToReverse);
  await changeStat(post.author, 'postsPublished', -1);
  if (likeCount) await changeStat(post.author, 'likesReceived', -likeCount);
  if (bookmarkCount) await changeStat(post.author, 'bookmarksReceived', -bookmarkCount);
  if (post.featuredRewardedAt) await changeStat(post.author, 'featuredPosts', -1);

  const commentsByAuthor = new Map();
  for (const comment of comments) {
    const key = String(comment.author);
    commentsByAuthor.set(key, (commentsByAuthor.get(key) || 0) + 1);
  }
  for (const [commenterId, count] of commentsByAuthor.entries()) {
    await applyXp(commenterId, -2 * count);
    await changeStat(commenterId, 'commentsWritten', -count);
  }

  await Promise.all([
    Comment.deleteMany({ post: post._id }),
    Bookmark.deleteMany({ post: post._id }),
    Post.deleteOne({ _id: post._id })
  ]);
  res.json({ message: 'Post deleted.' });
}));

router.put('/:id/like', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid post ID.' });
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  if (post.author.equals(req.user._id)) return res.status(400).json({ message: 'You cannot like your own post.' });

  const result = await Post.updateOne(
    { _id: post._id, likes: { $ne: req.user._id } },
    { $addToSet: { likes: req.user._id }, $inc: { likeCount: 1 } }
  );
  if (result.modifiedCount) {
    await applyXp(post.author, 2);
    await changeStat(post.author, 'likesReceived', 1);
  }
  const updated = await Post.findById(post._id).select('likeCount').lean();
  res.json({ liked: true, likeCount: updated.likeCount, message: result.modifiedCount ? 'Like added.' : 'You already liked this post.' });
}));

router.delete('/:id/like', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid post ID.' });
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  const result = await Post.updateOne(
    { _id: post._id, likes: req.user._id },
    { $pull: { likes: req.user._id }, $inc: { likeCount: -1 } }
  );
  if (result.modifiedCount) {
    await applyXp(post.author, -2);
    await changeStat(post.author, 'likesReceived', -1);
  }
  const updated = await Post.findById(post._id).select('likeCount').lean();
  res.json({ liked: false, likeCount: Math.max(0, updated?.likeCount || 0) });
}));

router.put('/:id/bookmark', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid post ID.' });
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  if (post.author.equals(req.user._id)) return res.status(400).json({ message: 'You cannot bookmark your own post.' });

  try {
    await Bookmark.create({ user: req.user._id, post: post._id });
    await Post.updateOne({ _id: post._id }, { $inc: { bookmarkCount: 1 } });
    await applyXp(post.author, 3);
    await changeStat(post.author, 'bookmarksReceived', 1);
    return res.json({ bookmarked: true, message: 'Saved to your bookmarks.' });
  } catch (error) {
    if (error.code === 11000) return res.json({ bookmarked: true, message: 'This post is already bookmarked.' });
    throw error;
  }
}));

router.delete('/:id/bookmark', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid post ID.' });
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  const bookmark = await Bookmark.findOneAndDelete({ user: req.user._id, post: post._id });
  if (bookmark) {
    await Post.updateOne({ _id: post._id, bookmarkCount: { $gt: 0 } }, { $inc: { bookmarkCount: -1 } });
    await applyXp(post.author, -3);
    await changeStat(post.author, 'bookmarksReceived', -1);
  }
  res.json({ bookmarked: false, message: 'Removed from bookmarks.' });
}));

router.get('/:id/comments', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid post ID.' });
  const comments = await Comment.find({ post: req.params.id })
    .sort({ createdAt: 1 })
    .populate('author', 'username level theme')
    .lean();
  res.json({ comments });
}));

router.post('/:id/comments', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid post ID.' });
  const content = String(req.body.content || '').trim();
  if (!content || content.length > 1000) return res.status(400).json({ message: 'Comment must contain 1–1,000 characters.' });
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  if (post.author.equals(req.user._id)) return res.status(400).json({ message: 'You cannot comment on your own post.' });

  const comment = await Comment.create({ post: post._id, author: req.user._id, content });
  await Post.updateOne({ _id: post._id }, { $inc: { commentCount: 1 } });
  await applyXp(req.user._id, 2);
  await changeStat(req.user._id, 'commentsWritten', 1);
  await applyXp(post.author, 3);
  const populated = await Comment.findById(comment._id).populate('author', 'username level theme').lean();
  res.status(201).json({ comment: populated, message: 'Comment posted. You earned 2 XP.' });
}));

module.exports = router;
