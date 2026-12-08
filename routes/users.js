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