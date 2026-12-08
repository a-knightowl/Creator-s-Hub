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