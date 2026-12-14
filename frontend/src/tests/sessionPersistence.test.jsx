import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY, AuthProvider, useAuth } from '../context/AuthContext';
import authApi from '../api/auth.api';

vi.mock('../api/auth.api');

function Probe() {
  const { user, initialising } = useAuth();
  if (initialising) return <div>checking session</div>;
  return <div>{user ? `user:${user.name}` : 'anonymous'}</div>;
}

function renderProbe() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
}

function seedSession(user) {
  sessionStorage.setItem(AUTH_TOKEN_KEY, 'token-1');
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
}

afterEach(() => {
  sessionStorage.clear();
});

describe('Session persistence (AC-6)', () => {
  it('[AC-6] restores the session from sessionStorage and re-validates with GET /auth/me', async () => {
    seedSession({ id: 'u1', name: 'Cached Name', role: 'STUDENT' });
    authApi.getMe.mockResolvedValue({ id: 'u1', name: 'Server Name', role: 'STUDENT' });

    renderProbe();

    expect(await screen.findByText('user:Server Name')).toBeInTheDocument();
    expect(authApi.getMe).toHaveBeenCalledTimes(1);
    expect(JSON.parse(sessionStorage.getItem(AUTH_USER_KEY)).name).toBe('Server Name');
  });

  it('[AC-6] clears a persisted session that no longer validates', async () => {
    seedSession({ id: 'u1', name: 'Stale User', role: 'STUDENT' });
    authApi.getMe.mockRejectedValue({
      response: { status: 401, data: { error: { code: 'AUTH_TOKEN_EXPIRED' } } },
    });

    renderProbe();

    expect(await screen.findByText('anonymous')).toBeInTheDocument();
    expect(sessionStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
    expect(sessionStorage.getItem(AUTH_USER_KEY)).toBeNull();
  });

  it('[AC-6] skips GET /auth/me when there is no stored token', () => {
    renderProbe();

    expect(screen.getByText('anonymous')).toBeInTheDocument();
    expect(authApi.getMe).not.toHaveBeenCalled();
  });
});
