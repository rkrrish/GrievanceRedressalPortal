/**
 * Deterministic environment for every Jest test file.
 * Individual tests may override a value *before* requiring the app/env module.
 */
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/grievance_test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_0123456789abcdef0123456789abcdef';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';
process.env.CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';
process.env.UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads-test';
process.env.MAX_FILE_SIZE_BYTES = process.env.MAX_FILE_SIZE_BYTES || '5242880';
process.env.MAX_FILES_PER_UPLOAD = process.env.MAX_FILES_PER_UPLOAD || '3';
process.env.REOPEN_WINDOW_DAYS = process.env.REOPEN_WINDOW_DAYS || '7';
process.env.MAX_REOPENS_ALLOWED = process.env.MAX_REOPENS_ALLOWED || '2';
process.env.LOG_LEVEL = process.env.LOG_LEVEL || 'error';
process.env.RATE_LIMIT_MAX = process.env.RATE_LIMIT_MAX || '300';
process.env.RATE_LIMIT_WINDOW_MS = process.env.RATE_LIMIT_WINDOW_MS || '900000';
