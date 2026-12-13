import { ROLES } from '../constants/roles';

export const ROLE_HOME = Object.freeze({
  [ROLES.STUDENT]: '/dashboard',
  [ROLES.FACULTY_STAFF]: '/dashboard',
  [ROLES.COMMITTEE_STUDENT]: '/committee',
  [ROLES.COMMITTEE_FACULTY]: '/committee',
  [ROLES.ADMIN]: '/admin/overview',
});

/** Landing route for an authenticated role; unknown roles fall back to login. */
export function roleHome(role) {
  return ROLE_HOME[role] ?? '/login';
}
