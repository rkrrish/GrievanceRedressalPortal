import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import App from '../App';
import AdminWorkspace from '../pages/admin/AdminWorkspace';
import { ADMIN_PANELS } from '../pages/admin/adminPanels';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY, AuthProvider } from '../context/AuthContext';
import authApi from '../api/auth.api';
import adminApi from '../api/admin.api';
import catalogApi from '../api/catalog.api';
import { ROLES } from '../constants/roles';

vi.mock('../api/auth.api');
vi.mock('../api/admin.api');
vi.mock('../api/catalog.api');

const ADMIN = {
  id: 'u-admin',
  name: 'Adi Admin',
  email: 'admin@cw0.edu',
  role: ROLES.ADMIN,
  designation: 'Registrar',
  department: null,
  institutionalId: null,
  phone: null,
  committeeIds: [],
  mustChangePassword: false,
};

const STUDENT = {
  ...ADMIN,
  id: 'u-student',
  name: 'Asha Rao',
  email: 'asha@cw0.edu',
  role: ROLES.STUDENT,
  designation: 'Student',
};

function renderApp({ user, path }) {
  authApi.getMe.mockResolvedValue(user);
  sessionStorage.setItem(AUTH_TOKEN_KEY, 'token-1');
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));

  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
}

/** Renders the shell without the auth frame, driven by the real registry. */
function renderWorkspace(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin" element={<AdminWorkspace />}>
          <Route index element={<Navigate to="/admin/overview" replace />} />
          {ADMIN_PANELS.map((panel) => (
            <Route key={panel.path} path={panel.path} element={panel.element} />
          ))}
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  catalogApi.categories.mockResolvedValue([]);
  catalogApi.listCommittees.mockResolvedValue([]);
  adminApi.listCommittees.mockResolvedValue([]);
  adminApi.stats.mockResolvedValue({
    tickets: { total: 0, byStatus: {}, byPriority: {}, byCommittee: [] },
    users: { active: 0, inactive: 0, byRole: {} },
  });
  adminApi.auditLogs.mockResolvedValue({
    items: [],
    meta: { page: 1, limit: 10, total: 0, totalPages: 1 },
  });
});

afterEach(() => {
  sessionStorage.clear();
});

describe('Admin workspace shell (FE-09)', () => {
  it('[AC-1] redirects /admin to the overview panel and highlights the active route', async () => {
    renderApp({ user: ADMIN, path: '/admin' });

    expect(
      await screen.findByRole('heading', { name: 'System Administration' })
    ).toBeInTheDocument();

    const sections = screen.getByRole('navigation', { name: 'Admin sections' });
    expect(within(sections).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Overview',
      'User Management',
      'Categories',
      'Audit Logs',
    ]);
    expect(within(sections).getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(await screen.findByText('Total Grievances')).toBeInTheDocument();
  });

  it('[AC-1] keeps the four D-26 admin links in the top navigation', async () => {
    renderApp({ user: ADMIN, path: '/admin/categories' });

    await screen.findByRole('heading', { name: 'System Administration' });

    const primaryNav = screen.getByRole('navigation', { name: 'Primary navigation' });
    expect(within(primaryNav).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(
      ['/admin/overview', '/admin/users', '/admin/categories', '/admin/audit-logs']
    );
  });

  it('[AC-6] keeps non-admins out of /admin/*', async () => {
    renderApp({ user: STUDENT, path: '/admin/users' });

    expect(await screen.findByText('My Grievances')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'System Administration' })
    ).not.toBeInTheDocument();
  });

  it('[AC-7] renders the registered FE-10 and FE-11 panels', async () => {
    const { unmount } = renderWorkspace('/admin/categories');

    const sections = screen.getByRole('navigation', { name: 'Admin sections' });
    expect(within(sections).getByRole('link', { name: 'Categories' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('heading', { name: 'Grievance Categories' })).toBeInTheDocument();

    unmount();
    renderWorkspace('/admin/audit-logs');
    expect(screen.getByRole('heading', { name: 'Audit Logs' })).toBeInTheDocument();
    expect(await screen.findByText('No audit records yet.')).toBeInTheDocument();
  });
});
