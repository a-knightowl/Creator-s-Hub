const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function optionalAuth(req, res, next) {
  try {
    const token = req.cookies?.ch_token;
    if (token) {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      req.user = await User.findById(payload.sub);
    }
  } catch (_) {
    req.user = null;
  }
  next();
}

async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.ch_token;
    if (!token) return res.status(401).json({ message: 'Please log in to continue.' });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ message: 'Your session is no longer valid. Please log in again.' });

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Your session has expired. Please log in again.' });
  }
}
