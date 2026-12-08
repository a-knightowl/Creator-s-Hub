const express = require('express');
const mongoose = require('mongoose');
const Comment = require('../models/Comment');
const Post = require('../models/Post');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');
const { applyXp, changeStat } = require('../utils/progression');
const router = express.Router();

router.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid comment ID.' });
  const comment = await Comment.findById(req.params.id);
  if (!comment) return res.status(404).json({ message: 'Comment not found.' });
  const post = await Post.findById(comment.post);
  if (!post) {
    await Comment.deleteOne({ _id: comment._id });
    return res.json({ message: 'Comment deleted.' });
  }
  const isCommentAuthor = comment.author.equals(req.user._id);
  const isPostAuthor = post.author.equals(req.user._id);
  if (!isCommentAuthor && !isPostAuthor && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'You cannot delete this comment.' });
  }

  await Comment.deleteOne({ _id: comment._id });
  await Post.updateOne({ _id: post._id, commentCount: { $gt: 0 } }, { $inc: { commentCount: -1 } });
  await applyXp(comment.author, -2);
  await changeStat(comment.author, 'commentsWritten', -1);
  await applyXp(post.author, -3);
  res.json({ message: 'Comment deleted.' });
}));

module.exports = router;
