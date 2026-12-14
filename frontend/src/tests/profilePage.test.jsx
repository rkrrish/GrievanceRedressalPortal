import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ProfilePage from '../pages/profile/ProfilePage';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY, AuthProvider } from '../context/AuthContext';
import authApi from '../api/auth.api';
import { ROLES } from '../constants/roles';

vi.mock('../api/auth.api');

const STUDENT = {
  id: 'u1',
  name: 'Asha Rao',
  email: 'asha@cw0.edu',
  role: ROLES.STUDENT,
  designation: 'Student',
  department: null,
  institutionalId: 'CW0-2026-001',
  phone: null,
  committeeIds: [],
  mustChangePassword: false,
};

function seedSession(user = STUDENT) {
  sessionStorage.setItem(AUTH_TOKEN_KEY, 'token-1');
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
}

function renderProfile() {
  seedSession();
  return render(
    <MemoryRouter initialEntries={['/profile']}>
      <AuthProvider>
        <Routes>
          <Route path="/profile" element={<ProfilePage />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  authApi.getMe.mockResolvedValue(STUDENT);
});

afterEach(() => {
  sessionStorage.clear();
});

describe('Profile page (AC-7)', () => {
  it('[AC-7] shows identity fields read-only and editable contact fields', async () => {
    renderProfile();
    await screen.findByText('Asha Rao');

    expect(screen.getByText('asha@cw0.edu')).toBeInTheDocument();
    expect(screen.getByText('CW0-2026-001')).toBeInTheDocument();
    expect(screen.getByLabelText('Phone')).toBeInTheDocument();
    expect(screen.getByLabelText('Department')).toBeInTheDocument();
  });

  it('[AC-7] saves phone and department and confirms success', async () => {
    authApi.updateProfile.mockResolvedValue({
      ...STUDENT,
      phone: '9876543210',
      department: 'Examination Cell',
    });

    renderProfile();
    await screen.findByText('Asha Rao');

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Phone'), '9876543210');
    await user.type(screen.getByLabelText('Department'), 'Examination Cell');
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(await screen.findByText('Profile updated.')).toBeInTheDocument();
    expect(authApi.updateProfile).toHaveBeenCalledWith({
      phone: '9876543210',
      department: 'Examination Cell',
    });

    const stored = JSON.parse(sessionStorage.getItem(AUTH_USER_KEY));
    expect(stored.phone).toBe('9876543210');
    expect(stored.department).toBe('Examination Cell');
  });

  it('[AC-7] surfaces a save failure', async () => {
    authApi.updateProfile.mockRejectedValue({
      response: {
        status: 400,
        data: {
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Phone number is invalid.' },
        },
      },
    });

    renderProfile();
    await screen.findByText('Asha Rao');

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Phone'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(await screen.findByText('Phone number is invalid.')).toBeInTheDocument();
  });
});
