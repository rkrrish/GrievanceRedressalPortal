import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import ProtectedRoute from '../components/layout/ProtectedRoute';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY, AuthProvider } from '../context/AuthContext';
import authApi from '../api/auth.api';
import { ROLES } from '../constants/roles';

vi.mock('../api/auth.api');

const STUDENT = {
  id: 'u1',
  name: 'Asha Rao',
  email: 'asha@cw0.edu',
  role: ROLES.STUDENT,
  mustChangePassword: false,
};
const ADMIN = { ...STUDENT, id: 'u2', name: 'Adi Admin', role: ROLES.ADMIN };
const MUST_CHANGE = { ...STUDENT, mustChangePassword: true };

function LoginProbe() {
  const location = useLocation();
  return <div>Login page from:{location.state?.from ?? 'none'}</div>;
}

function seedSession(user) {
  sessionStorage.setItem(AUTH_TOKEN_KEY, 'token-1');
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
}

function renderGuarded({ user = null, path = '/admin/users', roles = null } = {}) {
  authApi.getMe.mockResolvedValue(user ?? STUDENT);
  if (user) seedSession(user);

  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginProbe />} />
          <Route path="/dashboard" element={<div>Dashboard home</div>} />
          <Route path="/change-password" element={<div>Change password page</div>} />
          <Route element={<ProtectedRoute roles={roles} />}>
            <Route path="/admin/users" element={<div>Admin users page</div>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

afterEach(() => {
  sessionStorage.clear();
});

describe('Route guard (AC-2, AC-4)', () => {
  it('[AC-4] sends unauthenticated visitors to /login and keeps the attempted path', async () => {
    renderGuarded();

    expect(await screen.findByText('Login page from:/admin/users')).toBeInTheDocument();
    expect(authApi.getMe).not.toHaveBeenCalled();
  });

  it('[AC-4] redirects a wrong-role visitor to their own home', async () => {
    renderGuarded({ user: STUDENT, roles: [ROLES.ADMIN] });

    expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
    expect(screen.queryByText('Admin users page')).not.toBeInTheDocument();
  });

  it('[AC-4] lets the matching role through', async () => {
    renderGuarded({ user: ADMIN, roles: [ROLES.ADMIN] });

    expect(await screen.findByText('Admin users page')).toBeInTheDocument();
  });

  it('[AC-2] traps a pending password change on /change-password', async () => {
    renderGuarded({ user: MUST_CHANGE, path: '/admin/users' });

    expect(await screen.findByText('Change password page')).toBeInTheDocument();
    expect(screen.queryByText('Admin users page')).not.toBeInTheDocument();
  });
});
