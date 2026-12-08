require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const connectDatabase = require('./config/db');
const Achievement = require('./models/Achievement');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const postRoutes = require('./routes/posts');
const bookmarkRoutes = require('./routes/bookmarks');
const commentRoutes = require('./routes/comments');
const achievementRoutes = require('./routes/achievements');
const adminRoutes = require('./routes/admin');

const app = express();
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      styleSrcAttr: ["'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null
    }
  }
}));

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many requests. Please slow down and try again.' }
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Try again later.' }
});

app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/bookmarks', bookmarkRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/achievements', achievementRoutes);
app.use('/api/admin', adminRoutes);

const publicDirectory = path.join(__dirname, 'public');
app.use(express.static(publicDirectory));
app.get(/^\/(?!api(?:\/|$)).*/, (req, res) => res.sendFile(path.join(publicDirectory, 'index.html')));

app.use((req, res) => res.status(404).json({ message: 'Route not found.' }));
app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  if (error.code === 11000) return res.status(409).json({ message: 'That username or email is already in use.' });
  if (error.name === 'ValidationError') return res.status(400).json({ message: 'Some submitted information is invalid.' });
  if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid identifier.' });
  res.status(500).json({ message: 'Something went wrong on the server.' });
});

const starterAchievements = [
  { key: 'first_creation', title: 'First Creation', description: 'Publish your first post.', icon: '✦', requirement: 'Publish 1 post' },
  { key: 'rising_creator', title: 'Rising Creator', description: 'Build a growing body of work.', icon: '↗', requirement: 'Publish 10 posts' },
  { key: 'popular_creator', title: 'Popular Creator', description: 'Your work has earned serious appreciation.', icon: '♥', requirement: 'Receive 100 likes' },
  { key: 'community_contributor', title: 'Community Contributor', description: 'Take part in the conversations that make this community.', icon: '✎', requirement: 'Write 50 comments' },
  { key: 'featured_creator', title: 'Featured Creator', description: 'Have one of your posts selected by the Hub team.', icon: '★', requirement: 'Have a post featured' }
];

async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.toLowerCase().includes('replace_this')) {
    throw new Error('JWT_SECRET must be set in .env and contain at least 32 characters.');
  }
  await connectDatabase();
  for (const achievement of starterAchievements) {
    await Achievement.updateOne({ key: achievement.key }, { $setOnInsert: achievement }, { upsert: true });
  }
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => console.log(`Creator's Hub is running at http://localhost:${port}`));
}

start().catch((error) => {
  console.error('Unable to start Creator\'s Hub:', error.message);
  process.exit(1);
});

process.on('SIGINT', async () => {
  await mongoose.disconnect();
  process.exit(0);
});
