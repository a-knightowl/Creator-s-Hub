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
