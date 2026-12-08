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