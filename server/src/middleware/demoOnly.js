const AppError = require('../utils/AppError');

// Demo endpoints (alert simulator, tampering) are switched off unless ENABLE_DEMO_TOOLS=true.
module.exports = (req, res, next) => {
  if (process.env.ENABLE_DEMO_TOOLS !== 'true') {
    return next(new AppError(404, 'Demo tools are disabled'));
  }
  return next();
};
