const express = require('express');
const User = require('../models/User');
const Achievement = require('../models/Achievement');
const Post = require('../models/Post');
const Bookmark = require('../models/Bookmark');
const { optionalAuth, requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');
const { publicUser, availableThemes } = require('../utils/progression');

const router = express.Router();
