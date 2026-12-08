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