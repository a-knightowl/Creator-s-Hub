const express = require('express');
const Bookmark = require('../models/Bookmark');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');
const router = express.Router();

router.get('/', requireAuth, asyncHandler(async (req, res) => {
  const bookmarks = await Bookmark.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .populate({ path: 'post', populate: { path: 'author', select: 'username level theme' } })
    .lean();
  const posts = bookmarks.filter((item) => item.post).map((item) => ({
    ...item.post,
    likedByMe: item.post.likes?.some((id) => String(id) === String(req.user._id)) || false,
    bookmarkedByMe: true,
    likes: undefined
  }));
  res.json({ posts });
}));

module.exports = router;
