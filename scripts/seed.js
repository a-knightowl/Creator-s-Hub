require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDatabase = require('../config/db');
const User = require('../models/User');
const Achievement = require('../models/Achievement');

const achievements = [
  { key: 'first_creation', title: 'First Creation', description: 'Publish your first post.', icon: '✦', requirement: 'Publish 1 post' },
  { key: 'rising_creator', title: 'Rising Creator', description: 'Build a growing body of work.', icon: '↗', requirement: 'Publish 10 posts' },
  { key: 'popular_creator', title: 'Popular Creator', description: 'Your work has earned serious appreciation.', icon: '♥', requirement: 'Receive 100 likes' },
  { key: 'community_contributor', title: 'Community Contributor', description: 'Take part in the conversations that make this community.', icon: '✎', requirement: 'Write 50 comments' },
  { key: 'featured_creator', title: 'Featured Creator', description: 'Have one of your posts selected by the Hub team.', icon: '★', requirement: 'Have a post featured' }
];

async function seed() {
  await connectDatabase();
  for (const item of achievements) {
    await Achievement.updateOne({ key: item.key }, { $set: item }, { upsert: true });
  }
  console.log('Achievement catalogue is ready.');

  const username = String(process.env.ADMIN_USERNAME || 'hubadmin').trim().toLowerCase();
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (!email || password.length < 12) {
    console.log('Admin account not created. Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) in .env, then run npm run seed again.');
  } else {
    const existing = await User.findOne({ email });
    const passwordHash = await bcrypt.hash(password, 12);
    if (existing) {
      existing.username = username;
      existing.password = passwordHash;
      existing.role = 'admin';
      await existing.save();
      console.log(`Administrator account updated from .env: ${email}`);
    } else {
      await User.create({ username, email, password: passwordHash, role: 'admin' });
      console.log(`Administrator account created: ${email}`);
    }
  }
  await require('mongoose').disconnect();
}

seed().catch(async (error) => {
  console.error(error);
  await require('mongoose').disconnect();
  process.exit(1);
});
