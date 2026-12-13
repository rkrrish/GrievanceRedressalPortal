import { ROLES } from './roles';

/**
 * Top-navigation data per role (Addendum D-26). The header receives this shape:
 *   { key: string, label: string, to: string }
 * Routes are added by later tickets; the data is centralised here so no shell
 * component ever has to know per-role link lists.
 */
export const NAV_BY_ROLE = Object.freeze({
  [ROLES.STUDENT]: [
    { key: 'dashboard', label: 'Dashboard', to: '/dashboard' },
    { key: 'new-grievance', label: 'New Grievance', to: '/tickets/new' },
    { key: 'profile', label: 'Profile', to: '/profile' },
  ],
  [ROLES.FACULTY_STAFF]: [
    { key: 'dashboard', label: 'Dashboard', to: '/dashboard' },
    { key: 'new-grievance', label: 'New Grievance', to: '/tickets/new' },
    { key: 'profile', label: 'Profile', to: '/profile' },
  ],
  [ROLES.COMMITTEE_STUDENT]: [
    { key: 'committee', label: 'Committee Queue', to: '/committee' },
    { key: 'assigned', label: 'Assigned to Me', to: '/committee/assigned' },
    { key: 'profile', label: 'Profile', to: '/profile' },
  ],
  [ROLES.COMMITTEE_FACULTY]: [
    { key: 'committee', label: 'Committee Queue', to: '/committee' },
    { key: 'assigned', label: 'Assigned to Me', to: '/committee/assigned' },
    { key: 'profile', label: 'Profile', to: '/profile' },
  ],
  [ROLES.ADMIN]: [
    { key: 'overview', label: 'Overview', to: '/admin/overview' },
    { key: 'users', label: 'User Management', to: '/admin/users' },
    { key: 'categories', label: 'Categories', to: '/admin/categories' },
    { key: 'audit-logs', label: 'Audit Logs', to: '/admin/audit-logs' },
  ],
});

export function navItemsForRole(role) {
  return NAV_BY_ROLE[role] ?? [];
}
