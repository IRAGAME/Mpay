const env = require('../config/env');

const logger = {
  info(...args) {
    console.log(`[INFO]`, ...args);
  },
  warn(...args) {
    console.warn(`[WARN]`, ...args);
  },
  error(...args) {
    console.error(`[ERROR]`, ...args);
  },
  debug(...args) {
    if (env.nodeEnv === 'development') {
      console.debug(`[DEBUG]`, ...args);
    }
  },
};

module.exports = logger;
