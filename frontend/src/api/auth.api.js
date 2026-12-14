import axiosClient, { unwrapData } from './axiosClient';

/**
 * Auth & profile resource wrappers (FE-01). Uses the shared axios client only;
 * pages never import axios. Response shapes follow Addendum D.1 (AuthUser).
 */

/** POST /auth/login → { accessToken, expiresIn, user } */
export async function login({ email, password }) {
  const response = await axiosClient.post('/auth/login', { email, password });
  return unwrapData(response);
}

/** POST /auth/change-password → { accessToken, expiresIn, user } */
export async function changePassword({ currentPassword, newPassword }) {
  const response = await axiosClient.post('/auth/change-password', {
    currentPassword,
    newPassword,
  });
  return unwrapData(response);
}

/** POST /auth/logout → 204 No Content */
export async function logout() {
  await axiosClient.post('/auth/logout');
}

/** GET /auth/me → AuthUser */
export async function getMe() {
  const response = await axiosClient.get('/auth/me');
  return unwrapData(response);
}

/** PATCH /users/me → AuthUser */
export async function updateProfile({ phone, department }) {
  const response = await axiosClient.patch('/users/me', { phone, department });
  return unwrapData(response);
}

const authApi = { login, changePassword, logout, getMe, updateProfile };

export default authApi;
