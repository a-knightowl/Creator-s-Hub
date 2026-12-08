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