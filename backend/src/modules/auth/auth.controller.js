/**
 * Auth HTTP controller (BE-03). Thin: parse → service → response envelope.
 */
const { ok, noContent } = require('../../shared/response');
const authService = require('./auth.service');

async function login(req, res) {
  const result = await authService.login({
    email: req.body.email,
    password: req.body.password,
    req,
  });
  return ok(res, result);
}

async function changePassword(req, res) {
  const result = await authService.changePassword({
    userId: req.user.id,
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
    req,
  });
  return ok(res, result);
}

async function logout(req, res) {
  await authService.logout({ userId: req.user.id, req });
  return noContent(res);
}

async function me(req, res) {
  return ok(res, authService.me(req.user));
}

module.exports = {
  login,
  changePassword,
  logout,
  me,
};
