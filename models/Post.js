const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
  content: { type: String, required: true, trim: true, minlength: 20, maxlength: 12000 },
  category: { type: String, enum: ['Articles', 'Stories', 'Tutorials', 'Ideas'], required: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  likeCount: { type: Number, default: 0, min: 0 },
  commentCount: { type: Number, default: 0, min: 0 },
  bookmarkCount: { type: Number, default: 0, min: 0 },
  isFeatured: { type: Boolean, default: false },
  featuredAt: { type: Date, default: null },
  featuredRewardedAt: { type: Date, default: null }
}, { timestamps: true });

postSchema.index({ createdAt: -1 });
postSchema.index({ isFeatured: -1, featuredAt: -1 });
postSchema.index({ category: 1, createdAt: -1 });

module.exports = mongoose.model('Post', postSchema);
