const express = require('express');
const User = require('../models/User');
const Achievement = require('../models/Achievement');
const Post = require('../models/Post');
const Bookmark = require('../models/Bookmark');
const { optionalAuth, requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');
const { publicUser, availableThemes } = require('../utils/progression');

const router = express.Router();

router.get('/leaderboard', asyncHandler(async (req, res) => {
  const users = await User.find({ role: 'user' })
    .sort({ xp: -1, createdAt: 1 })
    .limit(25)
    .select('username bio xp level theme achievements stats createdAt')
    .lean();
  res.json({ users: users.map((user) => publicUser(user)) });
}));

router.patch('/me', requireAuth, asyncHandler(async (req, res) => {
  const updates = {};
  if (req.body.username !== undefined) {
    const username = String(req.body.username).trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      return res.status(400).json({ message: 'Username must be 3–20 characters and contain only letters, numbers, or underscores.' });
    }
    updates.username = username;
  }
  if (req.body.bio !== undefined) {
    const bio = String(req.body.bio).trim();
    if (bio.length > 180) return res.status(400).json({ message: 'Your bio cannot exceed 180 characters.' });
    updates.bio = bio;
  }
  if (req.body.theme !== undefined) {
    const theme = String(req.body.theme);
    const themeInfo = availableThemes(req.user.level).find((item) => item.theme === theme);
    if (!themeInfo) return res.status(403).json({ message: 'That profile theme has not been unlocked yet.' });
    updates.theme = theme;
  }
  if (!Object.keys(updates).length) return res.status(400).json({ message: 'There are no profile changes to save.' });

  const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true, runValidators: true });
  res.json({ user: publicUser(user) });
}));

router.get('/:username', optionalAuth, asyncHandler(async (req, res) => {
  const username = String(req.params.username).toLowerCase();
  const user = await User.findOne({ username }).select('-email').lean();
  if (!user) return res.status(404).json({ message: 'Creator not found.' });

  const achievementDocs = await Achievement.find({ key: { $in: user.achievements || [] } }).lean();
  const posts = await Post.find({ author: user._id }).sort({ createdAt: -1 }).limit(30).lean();
  let bookmarkedIds = [];
  if (req.user && posts.length) {
    const bookmarks = await Bookmark.find({ user: req.user._id, post: { $in: posts.map((post) => post._id) } }).select('post').lean();
    bookmarkedIds = bookmarks.map((item) => String(item.post));
  }
  res.json({
    user: publicUser(user),
    achievements: achievementDocs,
    posts: posts.map((post) => ({
      ...post,
      likedByMe: Boolean(req.user && post.likes.some((id) => String(id) === String(req.user._id))),
      bookmarkedByMe: bookmarkedIds.includes(String(post._id)),
      likes: undefined,
      author: { _id: user._id, username: user.username, level: user.level, theme: user.theme }
    }))
  });
}));

module.exports = router;
