import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import { NAV_BY_ROLE, navItemsForRole } from '../constants/nav';
import { COMMITTEE_ROLES, COMPLAINANT_ROLES, ROLES } from '../constants/roles';

function labels(role) {
  return navItemsForRole(role).map((item) => item.label);
}

function renderShell({ role = ROLES.ADMIN, path = '/admin/users', navDisabled = false } = {}) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppLayout
        user={{ name: 'Asha Rao', role }}
        navItems={navItemsForRole(role)}
        navDisabled={navDisabled}
        onLogout={vi.fn()}
      >
        <p>Page content</p>
      </AppLayout>
    </MemoryRouter>
  );
}

describe('Role navigation (AC-5, AC-2)', () => {
  it('[AC-5] exposes exactly the D-26 links per role, never more than four', () => {
    for (const role of COMPLAINANT_ROLES) {
      expect(labels(role)).toEqual(['Dashboard', 'New Grievance', 'Profile']);
    }
    for (const role of COMMITTEE_ROLES) {
      expect(labels(role)).toEqual(['Committee Queue', 'Assigned to Me', 'Profile']);
    }
    expect(labels(ROLES.ADMIN)).toEqual([
      'Overview',
      'User Management',
      'Categories',
      'Audit Logs',
    ]);

    for (const items of Object.values(NAV_BY_ROLE)) {
      expect(items.length).toBeLessThanOrEqual(4);
    }
  });

  it('[AC-5] highlights the active link and keeps the profile/logout affordances', () => {
    renderShell();

    expect(screen.getByRole('link', { name: 'User Management' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Asha Rao' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('button', { name: /logout/i })).toBeInTheDocument();
  });

  it('[AC-2] disables every nav link during a forced password change but keeps Logout', () => {
    renderShell({ role: ROLES.STUDENT, path: '/change-password', navDisabled: true });

    expect(screen.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: /logout/i })).toBeInTheDocument();
  });
});
