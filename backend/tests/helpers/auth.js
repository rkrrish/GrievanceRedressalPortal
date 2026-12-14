/**
 * Auth test helpers (BE-03): create a provisioned user and log them in.
 *
 * The helper uses the public module interfaces only, so it exercises the same
 * path production code uses.
 */
const request = require('supertest');
const users = require('../../src/modules/users');
const { ROLES } = require('../../src/constants/roles');

const DEFAULT_PASSWORD = 'Passw0rd!23';

const DEFAULT_DESIGNATIONS = Object.freeze({
  [ROLES.STUDENT]: 'Student',
  [ROLES.FACULTY_STAFF]: 'Staff',
  [ROLES.COMMITTEE_STUDENT]: 'Student Member',
  [ROLES.COMMITTEE_FACULTY]: 'Professor',
  [ROLES.ADMIN]: 'Administrator',
});

let sequence = 0;

function nextEmail(role) {
  sequence += 1;
  return `${role.toLowerCase()}-${Date.now()}-${sequence}@example.edu`;
}

/**
 * Create a provisioned user. Defaults to an active user who is not forced to
 * change their password; pass `{ mustChangePassword: true }` to exercise the
 * temporary-password gate.
 */
async function createTestUser(overrides = {}) {
  const {
    role = ROLES.STUDENT,
    password = DEFAULT_PASSWORD,
    name = 'Test User',
    email,
    designation,
    mustChangePassword = false,
    ...rest
  } = overrides;

  return users.createUser({
    name,
    email: email || nextEmail(role),
    password,
    role,
    designation: designation || DEFAULT_DESIGNATIONS[role],
    mustChangePassword,
    ...rest,
  });
}

/**
 * Create a user and log them in.
 *
 * @param {string} [role]
 * @param {object} [overrides] passed to createTestUser (e.g. committeeIds)
 * @param {import('express').Express} [app]
 * @returns {Promise<{user: object, password: string, token: string,
 *   authHeader: string, loginResponse: object}>}
 */
async function loginAs(role = ROLES.STUDENT, overrides = {}, app) {
  const password = overrides.password || DEFAULT_PASSWORD;
  const user = await createTestUser({ role, password, ...overrides });
  const targetApp = app || require('../../src/app');

  const loginResponse = await request(targetApp)
    .post('/api/v1/auth/login')
    .send({ email: user.email, password });

  if (loginResponse.status !== 200) {
    throw new Error(
      `loginAs failed for ${role}: ${loginResponse.status} ${JSON.stringify(loginResponse.body)}`
    );
  }

  const token = loginResponse.body.data.accessToken;
  return {
    user,
    password,
    token,
    authHeader: `Bearer ${token}`,
    loginResponse,
  };
}

module.exports = {
  DEFAULT_PASSWORD,
  createTestUser,
  loginAs,
};
