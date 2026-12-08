const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    minlength: 3,
    maxlength: 20,
    match: /^[a-z0-9_]+$/
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    maxlength: 254
  },
  password: { type: String, required: true, select: false },
  bio: { type: String, default: '', maxlength: 180 },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  xp: { type: Number, default: 0, min: 0 },
  level: { type: Number, default: 1, min: 1 },
  theme: { type: String, enum: ['slate', 'ocean', 'violet', 'amber', 'crimson'], default: 'slate' },
  achievements: { type: [String], default: [] },
  stats: {
    postsPublished: { type: Number, default: 0, min: 0 },
    likesReceived: { type: Number, default: 0, min: 0 },
    commentsWritten: { type: Number, default: 0, min: 0 },
    bookmarksReceived: { type: Number, default: 0, min: 0 },
    featuredPosts: { type: Number, default: 0, min: 0 }
  }
}, { timestamps: true });

userSchema.index({ xp: -1, username: 1 });

module.exports = mongoose.model('User', userSchema);
