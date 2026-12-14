import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LoginPage from '../pages/auth/LoginPage';
import { AUTH_TOKEN_KEY, AuthProvider } from '../context/AuthContext';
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

function renderLogin(initialEntry = '/login') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dashboard" element={<div>Dashboard home</div>} />
          <Route path="/change-password" element={<div>Change password page</div>} />
          <Route path="/profile" element={<div>Profile page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/email address/i), 'asha@cw0.edu');
  await user.type(screen.getByLabelText(/^password/i), 'Secret123!');
  await user.click(screen.getByRole('button', { name: 'Sign In' }));
}

beforeEach(() => {
  authApi.login.mockResolvedValue({ accessToken: 'token-1', expiresIn: 28800, user: STUDENT });
});

afterEach(() => {
  sessionStorage.clear();
});

describe('Login page (AC-1, AC-2, AC-4)', () => {
  it('[AC-1] renders the Page 1 sign-in card with fields and a full-width submit', () => {
    renderLogin();

    expect(screen.getByRole('heading', { name: 'Sign In' })).toBeInTheDocument();
    expect(screen.getByText('Enter your institutional credentials')).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('[AC-1] renders an inline error alert for rejected credentials', async () => {
    authApi.login.mockRejectedValue({
      response: {
        status: 401,
        data: {
          success: false,
          error: { code: 'AUTH_INVALID_CREDENTIALS', message: 'Invalid credentials' },
        },
      },
    });

    renderLogin();
    await fillAndSubmit();

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(sessionStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
  });

  it('[AC-2] routes a signed-in user to their role home and stores the session', async () => {
    renderLogin();
    await fillAndSubmit();

    expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
    expect(sessionStorage.getItem(AUTH_TOKEN_KEY)).toBe('token-1');
  });

  it('[AC-2] routes a forced password change to /change-password', async () => {
    authApi.login.mockResolvedValue({
      accessToken: 'token-1',
      user: { ...STUDENT, mustChangePassword: true },
    });

    renderLogin();
    await fillAndSubmit();

    expect(await screen.findByText('Change password page')).toBeInTheDocument();
  });

  it('[AC-4] honours the return-to path recorded by the guard', async () => {
    renderLogin({ pathname: '/login', state: { from: '/profile' } });
    await fillAndSubmit();

    expect(await screen.findByText('Profile page')).toBeInTheDocument();
  });
});
