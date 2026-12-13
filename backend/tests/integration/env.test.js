const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const BACKEND_ROOT = path.resolve(__dirname, '../..');
const ENV_MODULE = path.join(BACKEND_ROOT, 'src/config/env.js');

function runEnvLoader(overrides = {}, remove = []) {
  const childEnv = { ...process.env, ...overrides };
  for (const key of remove) {
    delete childEnv[key];
  }
  return spawnSync(process.execPath, ['-e', `require(${JSON.stringify(ENV_MODULE)})`], {
    cwd: os.tmpdir(),
    env: childEnv,
    encoding: 'utf8',
  });
}

const VALID_ENV = {
  NODE_ENV: 'test',
  PORT: '5000',
  MONGO_URI: 'mongodb://127.0.0.1:27017/grievance_test',
  JWT_SECRET: 'test_jwt_secret_0123456789abcdef0123456789abcdef',
  JWT_EXPIRES_IN: '8h',
  CORS_ORIGIN: 'http://localhost:5173',
  UPLOAD_DIR: './uploads',
  MAX_FILE_SIZE_BYTES: '5242880',
  MAX_FILES_PER_UPLOAD: '3',
  REOPEN_WINDOW_DAYS: '7',
  MAX_REOPENS_ALLOWED: '2',
  LOG_LEVEL: 'info',
};

describe('BE-00 environment validation', () => {
  test('AC-5: missing required variables exit with a clear message', () => {
    const result = runEnvLoader(VALID_ENV, ['MONGO_URI', 'JWT_SECRET']);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Invalid environment configuration');
    expect(result.stderr).toContain('MONGO_URI');
    expect(result.stderr).toContain('JWT_SECRET');
  });

  test('AC-5: invalid values exit with a clear message', () => {
    const result = runEnvLoader({ ...VALID_ENV, PORT: 'not-a-port' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('PORT');
  });

  test('AC-5: valid runtime env loads without ADMIN_* seed variables', () => {
    const result = runEnvLoader(VALID_ENV, [
      'ADMIN_FULL_NAME',
      'ADMIN_EMAIL',
      'ADMIN_INITIAL_PASSWORD',
    ]);

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
  });

  test('AC-5: .env.example lists every D-24 variable', () => {
    const example = fs.readFileSync(path.join(BACKEND_ROOT, '.env.example'), 'utf8');
    const required = [
      'NODE_ENV',
      'PORT',
      'MONGO_URI',
      'JWT_SECRET',
      'JWT_EXPIRES_IN',
      'CORS_ORIGIN',
      'UPLOAD_DIR',
      'MAX_FILE_SIZE_BYTES',
      'MAX_FILES_PER_UPLOAD',
      'REOPEN_WINDOW_DAYS',
      'MAX_REOPENS_ALLOWED',
      'LOG_LEVEL',
      'ADMIN_FULL_NAME',
      'ADMIN_EMAIL',
      'ADMIN_INITIAL_PASSWORD',
    ];

    for (const key of required) {
      expect(example).toMatch(new RegExp(`^${key}=`, 'm'));
    }
  });
});
