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