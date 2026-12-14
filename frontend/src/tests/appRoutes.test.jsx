import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY, AuthProvider } from '../context/AuthContext';
import authApi from '../api/auth.api';
import adminApi from '../api/admin.api';
import ticketsApi from '../api/tickets.api';
import { ROLES } from '../constants/roles';

vi.mock('../api/auth.api');
vi.mock('../api/admin.api');
vi.mock('../api/tickets.api');

const STUDENT = {
  id: 'u1',
  name: 'Asha Rao',
  email: 'asha@cw0.edu',
  role: ROLES.STUDENT,
  mustChangePassword: false,
};
const ADMIN = { ...STUDENT, id: 'u2', name: 'Adi Admin', role: ROLES.ADMIN };

function renderApp({ user = null, path = '/' } = {}) {
  authApi.getMe.mockResolvedValue(user ?? STUDENT);
  ticketsApi.list.mockResolvedValue({
    items: [],
    meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
  });
  ticketsApi.summary.mockResolvedValue({ total: 0, byStatus: {}, unassigned: 0 });
  adminApi.stats.mockResolvedValue({
    tickets: { total: 0, byStatus: {}, byPriority: {}, byCommittee: [] },
    users: { active: 0, inactive: 0, byRole: {} },
  });
  if (user) {
    sessionStorage.setItem(AUTH_TOKEN_KEY, 'token-1');
    sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  }

  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
}

afterEach(() => {
  sessionStorage.clear();
});

describe('App router wiring (AC-2, AC-4, AC-5)', () => {
  it('[AC-4] redirects an unauthenticated deep link to the sign-in page', async () => {
    renderApp({ path: '/profile' });

    expect(await screen.findByRole('heading', { name: 'Sign In' })).toBeInTheDocument();
  });

  it('[AC-4] bounces a student away from the admin workspace to their own home', async () => {
    renderApp({ user: STUDENT, path: '/admin/users' });

    expect(await screen.findByText('My Grievances')).toBeInTheDocument();
    expect(screen.getByText('Track and manage your submitted complaints.')).toBeInTheDocument();
  });

  it('[AC-5] renders the role-correct nav and the admin workspace shell', async () => {
    renderApp({ user: ADMIN, path: '/admin' });

    expect(
      await screen.findByRole('heading', { name: 'System Administration' })
    ).toBeInTheDocument();

    const primaryNav = screen.getByRole('navigation', { name: 'Primary navigation' });
    expect(within(primaryNav).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Overview',
      'User Management',
      'Categories',
      'Audit Logs',
    ]);

    const adminSections = screen.getByRole('navigation', { name: 'Admin sections' });
    expect(within(adminSections).getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(await screen.findByText('Total Grievances')).toBeInTheDocument();
  });

  it('[AC-2] keeps Logout usable during a forced password change', async () => {
    renderApp({ user: { ...STUDENT, mustChangePassword: true }, path: '/dashboard' });

    expect(await screen.findByRole('heading', { name: 'Update Password' })).toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toHaveAttribute('aria-disabled', 'true');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /logout/i }));

    expect(await screen.findByRole('heading', { name: 'Sign In' })).toBeInTheDocument();
    expect(sessionStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
  });
});
