const express = require('express');
const mongoose = require('mongoose');
const Post = require('../models/Post');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');
const { applyXp, changeStat } = require('../utils/progression');
const router = express.Router();

router.post('/posts/:id/feature', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid post ID.' });
  const featured = req.body.featured === true;
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });

  if (featured && !post.isFeatured) {
    post.isFeatured = true;
    post.featuredAt = new Date();
    if (!post.featuredRewardedAt) {
      post.featuredRewardedAt = new Date();
      await applyXp(post.author, 30);
      await changeStat(post.author, 'featuredPosts', 1);
    }
  } else if (!featured && post.isFeatured) {
    post.isFeatured = false;
  }

  await post.save();
  res.json({ isFeatured: post.isFeatured, message: featured ? 'Post featured.' : 'Post removed from featured.' });
}));

module.exports = router;
