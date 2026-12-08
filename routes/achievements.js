const express = require('express');
const Achievement = require('../models/Achievement');
const { asyncHandler } = require('../utils/http');

const router = express.Router();

router.get('/', asyncHandler(async (req, res) => {
  const achievements = await Achievement.find().sort({ _id: 1 }).lean();
  res.json({ achievements });
}));

module.exports = router;
