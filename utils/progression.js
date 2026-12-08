const User = require('../models/User');
const Achievement = require('../models/Achievement');

const ACHIEVEMENT_RULES = [
  { key: 'first_creation', test: (stats) => stats.postsPublished >= 1 },
  { key: 'rising_creator', test: (stats) => stats.postsPublished >= 10 },
  { key: 'popular_creator', test: (stats) => stats.likesReceived >= 100 },
  { key: 'community_contributor', test: (stats) => stats.commentsWritten >= 50 },
  { key: 'featured_creator', test: (stats) => stats.featuredPosts >= 1 }
];

const THEME_UNLOCKS = [
  { theme: 'slate', label: 'Slate', level: 1 },
  { theme: 'ocean', label: 'Ocean', level: 2 },
  { theme: 'violet', label: 'Violet', level: 3 },
  { theme: 'amber', label: 'Amber', level: 5 },
  { theme: 'crimson', label: 'Crimson', level: 10 }
];

function xpForLevel(level) {
  const safeLevel = Math.max(1, Number(level) || 1);
  return 100 * (safeLevel - 1) * safeLevel / 2;
}

function levelForXp(xp) {
  const safeXp = Math.max(0, Number(xp) || 0);
  let level = 1;
  while (safeXp >= xpForLevel(level + 1)) level += 1;
  return level;
}

function progressForUser(user) {
  const level = levelForXp(user.xp);
  const currentFloor = xpForLevel(level);
  const nextFloor = xpForLevel(level + 1);
  const intoLevel = Math.max(0, user.xp - currentFloor);
  const needed = nextFloor - currentFloor;
  return {
    level,
    currentXp: user.xp,
    xpIntoLevel: intoLevel,
    xpNeeded: needed,
    xpToNextLevel: Math.max(0, nextFloor - user.xp),
    progressPercent: Math.min(100, Math.round((intoLevel / needed) * 100))
  };
}

function dailyPostLimit(level) {
  if (level >= 5) return 10;
  if (level >= 3) return 5;
  return 3;
}

function availableThemes(level) {
  return THEME_UNLOCKS.filter((item) => level >= item.level);
}

async function applyXp(userId, amount) {
  if (!Number.isFinite(amount)) throw new Error('XP adjustment must be a finite number.');
  // A two-stage update pipeline keeps concurrent XP events from overwriting one another.
  const levelExpression = {
    $add: [1, {
      $floor: {
        $divide: [
          { $subtract: [{ $sqrt: { $add: [1, { $divide: [{ $multiply: [8, '$xp'] }, 100] }] } }, 1] },
          2
        ]
      }
    }]
  };
  return User.findOneAndUpdate(
    { _id: userId },
    [
      { $set: { xp: { $max: [0, { $add: [{ $ifNull: ['$xp', 0] }, amount] }] } } },
      { $set: { level: levelExpression } }
    ],
    { new: true }
  );
}

async function changeStat(userId, statName, amount) {
  const allowed = ['postsPublished', 'likesReceived', 'commentsWritten', 'bookmarksReceived', 'featuredPosts'];
  if (!allowed.includes(statName)) throw new Error('Invalid progression statistic.');
  if (!Number.isFinite(amount)) throw new Error('Statistic adjustment must be a finite number.');

  const user = await User.findOneAndUpdate(
    { _id: userId },
    [{ $set: { [`stats.${statName}`]: { $max: [0, { $add: [{ $ifNull: [`$stats.${statName}`, 0] }, amount] }] } } }],
    { new: true }
  );
  if (user) await checkAchievements(userId);
  return user;
}

async function checkAchievements(userId) {
  const user = await User.findById(userId).select('stats achievements');
  if (!user) return [];

  const unlocked = [];
  for (const rule of ACHIEVEMENT_RULES) {
    if (!user.achievements.includes(rule.key) && rule.test(user.stats)) {
      const result = await User.updateOne(
        { _id: userId, achievements: { $ne: rule.key } },
        { $addToSet: { achievements: rule.key } }
      );
      if (result.modifiedCount) unlocked.push(rule.key);
    }
  }

  if (unlocked.length) {
    return Achievement.find({ key: { $in: unlocked } }).lean();
  }
  return [];
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: String(user._id),
    username: user.username,
    bio: user.bio,
    role: user.role,
    xp: user.xp,
    level: user.level,
    theme: user.theme,
    achievements: user.achievements,
    stats: user.stats,
    createdAt: user.createdAt,
    progression: progressForUser(user),
    dailyPostLimit: dailyPostLimit(user.level),
    unlockedThemes: availableThemes(user.level)
  };
}

module.exports = {
  xpForLevel,
  levelForXp,
  progressForUser,
  dailyPostLimit,
  availableThemes,
  applyXp,
  changeStat,
  checkAchievements,
  publicUser
};
