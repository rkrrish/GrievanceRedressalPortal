import { describe, expect, it } from 'vitest';
import { formatDate, formatDateOnly } from '../utils/formatDate';
import { roleHome } from '../utils/roleHome';
import { navItemsForRole, NAV_BY_ROLE } from '../constants/nav';
import { ROLES } from '../constants/roles';

describe('Utilities', () => {
  it('formatDate renders ISO UTC timestamps in Asia/Kolkata', () => {
    const formatted = formatDate('2026-12-13T16:04:00.000Z');
    expect(formatted).toContain('13 Dec 2026');
    expect(formatted).toContain('9:34');
    expect(formatted).toMatch(/PM$/);
    expect(formatDateOnly('2026-12-13T16:04:00.000Z')).toBe('13 Dec 2026');
  });

  it('formatDate handles missing and invalid values defensively', () => {
    expect(formatDate(null)).toBe('');
    expect(formatDate(undefined)).toBe('');
    expect(formatDate('not-a-date')).toBe('');
  });

  it('roleHome maps every role to its Addendum D-26 home route', () => {
    expect(roleHome(ROLES.STUDENT)).toBe('/dashboard');
    expect(roleHome(ROLES.FACULTY_STAFF)).toBe('/dashboard');
    expect(roleHome(ROLES.COMMITTEE_STUDENT)).toBe('/committee');
    expect(roleHome(ROLES.COMMITTEE_FACULTY)).toBe('/committee');
    expect(roleHome(ROLES.ADMIN)).toBe('/admin/overview');
    expect(roleHome('UNKNOWN')).toBe('/login');
  });

  it('nav data is capped at four links per role and uses D-26 paths', () => {
    for (const [role, items] of Object.entries(NAV_BY_ROLE)) {
      expect(items.length, role).toBeLessThanOrEqual(4);
      for (const item of items) {
        expect(item).toEqual({
          key: expect.any(String),
          label: expect.any(String),
          to: expect.stringMatching(/^\//),
        });
      }
    }

    expect(navItemsForRole(ROLES.STUDENT).map((item) => item.label)).toEqual([
      'Dashboard',
      'New Grievance',
      'Profile',
    ]);
    expect(navItemsForRole(ROLES.ADMIN).map((item) => item.to)).toEqual([
      '/admin/overview',
      '/admin/users',
      '/admin/categories',
      '/admin/audit-logs',
    ]);
    expect(navItemsForRole(ROLES.COMMITTEE_STUDENT).map((item) => item.to)).toEqual([
      '/committee',
      '/committee/assigned',
      '/profile',
    ]);
    expect(navItemsForRole('UNKNOWN')).toEqual([]);
  });
});
