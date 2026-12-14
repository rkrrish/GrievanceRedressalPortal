import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ChangePasswordPage from '../pages/auth/ChangePasswordPage';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY, AuthProvider } from '../context/AuthContext';
import authApi from '../api/auth.api';
import { ROLES } from '../constants/roles';

vi.mock('../api/auth.api');

const STUDENT = {
  id: 'u1',
  name: 'Asha Rao',
  email: 'asha@cw0.edu',
  role: ROLES.STUDENT,
  mustChangePassword: true,
};

function seedSession() {
  sessionStorage.setItem(AUTH_TOKEN_KEY, 'token-1');
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(STUDENT));
}

function renderChangePassword() {
  seedSession();
  return render(
    <MemoryRouter initialEntries={['/change-password']}>
      <AuthProvider>
        <Routes>
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route path="/dashboard" element={<div>Dashboard home</div>} />
          <Route path="/login" element={<div>Login page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

async function fill({ current = 'OldPassw0rd!', next = 'NewPassw0rd!', confirm = 'NewPassw0rd!' } = {}) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/current password/i), current);
  await user.type(screen.getByLabelText(/^new password/i), next);
  await user.type(screen.getByLabelText(/confirm password/i), confirm);
  await user.click(screen.getByRole('button', { name: 'Update Password' }));
}

beforeEach(() => {
  authApi.getMe.mockResolvedValue(STUDENT);
});

afterEach(() => {
  sessionStorage.clear();
});

describe('Change password page (AC-3)', () => {
  it('[AC-3] enforces the 03 §3.5 password policy before calling the API', async () => {
    renderChangePassword();
    await screen.findByLabelText(/current password/i);

    await fill({ next: 'short', confirm: 'short' });

    expect(await screen.findByText('Password must be 8–64 characters.')).toBeInTheDocument();
    expect(authApi.changePassword).not.toHaveBeenCalled();
  });

  it('[AC-3] rejects a mismatched confirmation', async () => {
    renderChangePassword();
    await screen.findByLabelText(/current password/i);

    await fill({ confirm: 'Different1!' });

    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
    expect(authApi.changePassword).not.toHaveBeenCalled();
  });

  it('[AC-3] shows a wrong current password inline without logging out', async () => {
    authApi.changePassword.mockRejectedValue({
      response: {
        status: 400,
        data: {
          success: false,
          error: { code: 'AUTH_CURRENT_PASSWORD_INCORRECT', message: 'Wrong current password' },
        },
      },
    });

    renderChangePassword();
    await screen.findByLabelText(/current password/i);
    await fill();

    expect(await screen.findByText('Current password is incorrect.')).toBeInTheDocument();
    expect(screen.getByLabelText(/current password/i)).toBeInTheDocument();
    expect(sessionStorage.getItem(AUTH_TOKEN_KEY)).toBe('token-1');
  });

  it('[AC-3] stores the rotated token and moves to the role home on success', async () => {
    authApi.changePassword.mockResolvedValue({
      accessToken: 'token-2',
      user: { ...STUDENT, mustChangePassword: false },
    });

    renderChangePassword();
    await screen.findByLabelText(/current password/i);
    await fill();

    expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
    expect(sessionStorage.getItem(AUTH_TOKEN_KEY)).toBe('token-2');
    expect(authApi.changePassword).toHaveBeenCalledWith({
      currentPassword: 'OldPassw0rd!',
      newPassword: 'NewPassw0rd!',
    });
  });
});
