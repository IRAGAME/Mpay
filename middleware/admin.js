const { ForbiddenError } = require('../utils/errors');

function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new ForbiddenError('Admin access required'));
  }
  next();
}

module.exports = { adminOnly };
