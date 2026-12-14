import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import UsersPanel from '../pages/admin/panels/UsersPanel';
import adminApi from '../api/admin.api';
import { ROLES } from '../constants/roles';

vi.mock('../api/admin.api');

const COMMITTEES = [
  {
    id: 'c-acad',
    code: 'COMM_ACAD',
    name: 'Academic & Examination Committee',
    description: null,
    isActive: true,
  },
  {
    id: 'c-gen',
    code: 'COMM_GEN',
    name: 'General Grievance Committee',
    description: null,
    isActive: true,
  },
];

const ADMIN_USER = {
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
  lastLoginAt: null,
  isActive: true,
  createdAt: '2026-01-05T10:00:00.000Z',
};

const FACULTY_USER = {
  id: 'u-fac',
  name: 'Prof. Rao',
  email: 'rao@cw0.edu',
  role: ROLES.COMMITTEE_FACULTY,
  designation: 'Professor',
  department: 'CSE',
  institutionalId: 'FAC-1',
  phone: '9876543210',
  committeeIds: ['c-acad'],
  mustChangePassword: false,
  lastLoginAt: null,
  isActive: true,
  createdAt: '2026-01-06T10:00:00.000Z',
};

function renderPanel() {
  return render(<UsersPanel />);
}

function apiError(code, message = 'The request failed.') {
  return { response: { status: 409, data: { success: false, error: { code, message } } } };
}

beforeEach(() => {
  adminApi.listUsers.mockResolvedValue({
    items: [ADMIN_USER, FACULTY_USER],
    meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
  });
  adminApi.listCommittees.mockResolvedValue(COMMITTEES);
});

describe('Admin users panel (FE-09)', () => {
  it('[AC-2] renders the six required table columns and the user rows', async () => {
    renderPanel();

    expect(await screen.findByText('Adi Admin')).toBeInTheDocument();
    expect(screen.getByText('Prof. Rao')).toBeInTheDocument();
    expect(screen.getByText('Academic & Examination Committee')).toBeInTheDocument();

    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers).toEqual(['Name', 'Email', 'Role', 'Committees', 'Status', 'Actions']);
    expect(headers.length).toBeLessThanOrEqual(6);
  });

  it('[AC-2] debounces the search box and forwards it as the q filter', async () => {
    const user = userEvent.setup();
    renderPanel();
    await screen.findByText('Adi Admin');

    adminApi.listUsers.mockClear();
    await user.type(screen.getByLabelText('Search'), 'rao');

    await waitFor(() => expect(adminApi.listUsers).toHaveBeenCalledTimes(1));
    expect(adminApi.listUsers).toHaveBeenCalledWith(expect.objectContaining({ q: 'rao', page: 1 }));
  });

  it('[AC-2] maps the Role and Status filters onto the query params', async () => {
    const user = userEvent.setup();
    renderPanel();
    await screen.findByText('Adi Admin');

    await user.selectOptions(screen.getByLabelText('Role'), ROLES.COMMITTEE_FACULTY);
    await waitFor(() =>
      expect(adminApi.listUsers).toHaveBeenLastCalledWith(
        expect.objectContaining({ role: ROLES.COMMITTEE_FACULTY, page: 1 })
      )
    );

    await user.selectOptions(screen.getByLabelText('Status'), 'false');
    await waitFor(() =>
      expect(adminApi.listUsers).toHaveBeenLastCalledWith(
        expect.objectContaining({ role: ROLES.COMMITTEE_FACULTY, isActive: false, page: 1 })
      )
    );
  });

  it('[AC-2] requests the next page from the pagination bar', async () => {
    adminApi.listUsers.mockResolvedValue({
      items: [ADMIN_USER],
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });

    const user = userEvent.setup();
    renderPanel();
    await screen.findByText('Adi Admin');

    await user.click(screen.getByRole('button', { name: /next/i }));

    await waitFor(() =>
      expect(adminApi.listUsers).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }))
    );
  });

  it('[AC-3] requires committees for committee roles and clears them otherwise', async () => {
    const user = userEvent.setup();
    renderPanel();
    await screen.findByText('Adi Admin');

    await user.click(screen.getByRole('button', { name: '+ Create User' }));
    const dialog = screen.getByRole('dialog');

    const academic = within(dialog).getByRole('checkbox', {
      name: COMMITTEES[0].name,
    });
    expect(academic).toBeDisabled();

    await user.selectOptions(within(dialog).getByLabelText(/^Role/), ROLES.COMMITTEE_FACULTY);
    expect(academic).toBeEnabled();

    await user.click(academic);
    expect(academic).toBeChecked();

    await user.selectOptions(within(dialog).getByLabelText(/^Role/), ROLES.STUDENT);
    expect(academic).toBeDisabled();
    expect(academic).not.toBeChecked();
  });

  it('[AC-3] locks email when editing and hides the temporary-password field', async () => {
    const user = userEvent.setup();
    renderPanel();
    await screen.findByText('Adi Admin');

    const row = screen.getByText('Adi Admin').closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Edit' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('Email')).toHaveAttribute('readonly');
    expect(within(dialog).queryByLabelText('Temporary Password')).not.toBeInTheDocument();
  });

  it('[AC-3] maps DUPLICATE_EMAIL onto the email field', async () => {
    adminApi.createUser.mockRejectedValue(apiError('DUPLICATE_EMAIL'));

    const user = userEvent.setup();
    renderPanel();
    await screen.findByText('Adi Admin');
    await user.click(screen.getByRole('button', { name: '+ Create User' }));

    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^Name/), 'Riya Verma');
    await user.type(within(dialog).getByLabelText(/^Email/), 'riya@cw0.edu');
    await user.type(within(dialog).getByLabelText(/^Designation/), 'Student');
    await user.type(within(dialog).getByLabelText(/^Temporary Password/), 'Passw0rd!x');
    await user.click(within(dialog).getByRole('button', { name: 'Create User' }));

    expect(
      await within(dialog).findByText('A user with this email already exists.')
    ).toBeInTheDocument();
    expect(adminApi.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'riya@cw0.edu', committeeIds: [] })
    );
  });

  it('[AC-4] confirms deactivation and keeps the destructive action separated', async () => {
    adminApi.updateUser.mockResolvedValue({ ...ADMIN_USER, isActive: false });

    const user = userEvent.setup();
    renderPanel();
    await screen.findByText('Adi Admin');

    const row = screen.getByText('Adi Admin').closest('tr');
    const deactivate = within(row).getByRole('button', { name: 'Deactivate' });
    expect(deactivate).toHaveClass('destructive-spacing');

    await user.click(deactivate);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/will be signed out/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));

    await waitFor(() =>
      expect(adminApi.updateUser).toHaveBeenCalledWith(ADMIN_USER.id, { isActive: false })
    );
    expect(await screen.findByText('Adi Admin is now inactive.')).toBeInTheDocument();
  });

  it.each([
    ['USER_SELF_DEACTIVATION_FORBIDDEN', 'You cannot deactivate your own account.'],
    ['ADMIN_LAST_ACTIVE_PROTECTED', 'At least one active administrator must remain.'],
  ])('[AC-4] shows %s inline when deactivation is refused', async (code, message) => {
    adminApi.updateUser.mockRejectedValue(apiError(code));

    const user = userEvent.setup();
    renderPanel();
    await screen.findByText('Adi Admin');

    const row = screen.getByText('Adi Admin').closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Deactivate' }));

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));

    expect(await within(dialog).findByText(message)).toBeInTheDocument();
  });

  it('[AC-5] resets a password, shows a success notice, and never echoes it', async () => {
    adminApi.resetUserPassword.mockResolvedValue(undefined);

    const user = userEvent.setup();
    renderPanel();
    await screen.findByText('Prof. Rao');

    const row = screen.getByText('Prof. Rao').closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Reset PW' }));

    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^Temporary Password/), 'NewPassw0rd!');
    await user.click(within(dialog).getByRole('button', { name: 'Reset Password' }));

    expect(await screen.findByText(/Temporary password set for Prof\. Rao/)).toBeInTheDocument();
    expect(adminApi.resetUserPassword).toHaveBeenCalledWith(FACULTY_USER.id, 'NewPassw0rd!');
    expect(screen.queryByDisplayValue('NewPassw0rd!')).not.toBeInTheDocument();
    expect(screen.queryByText('NewPassw0rd!')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
