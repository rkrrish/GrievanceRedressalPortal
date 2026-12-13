/**
 * Minimal structured logger (no external dependency). Never pass secrets,
 * password hashes or raw tokens in `meta`.
 */
const env = require('../config/env');

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const activeLevel = LEVELS[env.LOG_LEVEL] || LEVELS.info;

function write(level, message, meta) {
  if (LEVELS[level] < activeLevel) return;

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
  };

  if (meta && typeof meta === 'object') {
    for (const [key, value] of Object.entries(meta)) {
      if (value instanceof Error) {
        entry[key] = { name: value.name, message: value.message, stack: value.stack };
      } else {
        entry[key] = value;
      }
    }
  }

  const line = `${JSON.stringify(entry)}\n`;
  if (level === 'error' || level === 'warn') {
    process.stderr.write(line);
  } else {
    process.stdout.write(line);
  }
}

const logger = {
  debug: (message, meta) => write('debug', message, meta),
  info: (message, meta) => write('info', message, meta),
  warn: (message, meta) => write('warn', message, meta),
  error: (message, meta) => write('error', message, meta),
};

module.exports = logger;
