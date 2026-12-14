import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CategoriesPanel from '../pages/admin/panels/CategoriesPanel';
import catalogApi from '../api/catalog.api';
import adminApi from '../api/admin.api';
import styles from '../pages/admin/panels/CategoriesPanel.module.css';

vi.mock('../api/catalog.api');
vi.mock('../api/admin.api');

const COMMITTEES = [
  { id: 'c-acad', code: 'COMM_ACAD', name: 'Academic & Examination Committee', isActive: true },
  { id: 'c-gen', code: 'COMM_GEN', name: 'General Grievance Committee', isActive: true },
  { id: 'c-rag', code: 'COMM_RAG', name: 'Ragging Committee', isActive: true },
  { id: 'c-acc', code: 'COMM_ACC', name: 'Accounts Committee', isActive: true },
];

const ACADEMIC_CATEGORY = {
  id: 'cat-acad',
  name: 'Academic/Exam',
  description: 'Exam paper rechecks and academic grievances.',
  committeeId: 'c-acad',
  committee: { id: 'c-acad', code: 'COMM_ACAD', name: 'Academic & Examination Committee' },
  defaultPriority: 'MEDIUM',
  isActive: true,
};

const RAGGING_CATEGORY = {
  id: 'cat-rag',
  name: 'Ragging',
  description: 'Ragging complaints are always handled as urgent.',
  committeeId: 'c-rag',
  committee: { id: 'c-rag', code: 'COMM_RAG', name: 'Ragging Committee' },
  defaultPriority: 'URGENT',
  isActive: false,
};

function apiError(code, message = 'The request failed.') {
  return { response: { status: 409, data: { success: false, error: { code, message } } } };
}

beforeEach(() => {
  catalogApi.categories.mockResolvedValue([ACADEMIC_CATEGORY, RAGGING_CATEGORY]);
  catalogApi.listCommittees.mockResolvedValue(COMMITTEES);
});

describe('Admin categories panel (FE-10)', () => {
  it('[AC-1][AC-5] renders six columns and includes inactive categories with muted text and an Inactive label', async () => {
    render(<CategoriesPanel />);

    expect(await screen.findByText('Academic/Exam')).toBeInTheDocument();
    expect(screen.getByText('Ragging')).toBeInTheDocument();

    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers).toEqual([
      'Name',
      'Committee',
      'Default Priority',
      'Status',
      'Description',
      'Actions',
    ]);
    expect(headers.length).toBeLessThanOrEqual(6);

    // The ADMIN list request includes inactive categories (D.2/G-05).
    expect(catalogApi.categories).toHaveBeenCalledWith({ includeInactive: true, limit: 50 });

    // Inactive rows are muted and labelled; active rows are not.
    expect(screen.getByText('Inactive')).toBeInTheDocument();
    expect(screen.getByText('Ragging')).toHaveClass(styles.inactiveText);
    expect(screen.getByText('Academic/Exam')).not.toHaveClass(styles.inactiveText);

    // Descriptions are truncated to keep the column readable.
    expect(
      screen.getByText('Exam paper rechecks and academic grievances.')
    ).toBeInTheDocument();
  });

  it('[AC-2][AC-5] creates a category with name, committee, priority and description', async () => {
    adminApi.createCategory.mockResolvedValue({
      id: 'cat-hostel',
      name: 'Hostel',
      description: 'Hostel and mess grievances.',
      committeeId: 'c-gen',
      committee: { id: 'c-gen', code: 'COMM_GEN', name: 'General Grievance Committee' },
      defaultPriority: 'HIGH',
      isActive: true,
    });

    const user = userEvent.setup();
    render(<CategoriesPanel />);
    await screen.findByText('Academic/Exam');

    await user.click(screen.getByRole('button', { name: '+ Create Category' }));
    const dialog = screen.getByRole('dialog');

    await user.type(within(dialog).getByLabelText(/^Name/), 'Hostel');
    await user.selectOptions(within(dialog).getByLabelText(/^Committee/), 'c-gen');
    await user.selectOptions(within(dialog).getByLabelText('Default Priority'), 'HIGH');
    await user.type(within(dialog).getByLabelText(/^Description/), 'Hostel and mess grievances.');
    await user.click(within(dialog).getByRole('button', { name: 'Create Category' }));

    await waitFor(() =>
      expect(adminApi.createCategory).toHaveBeenCalledWith({
        name: 'Hostel',
        defaultPriority: 'HIGH',
        description: 'Hostel and mess grievances.',
        committeeId: 'c-gen',
      })
    );
    expect(await screen.findByText('Hostel created.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('[AC-2] maps CATEGORY_DUPLICATE onto the name field', async () => {
    adminApi.createCategory.mockRejectedValue(apiError('CATEGORY_DUPLICATE'));

    const user = userEvent.setup();
    render(<CategoriesPanel />);
    await screen.findByText('Academic/Exam');

    await user.click(screen.getByRole('button', { name: '+ Create Category' }));
    const dialog = screen.getByRole('dialog');

    await user.type(within(dialog).getByLabelText(/^Name/), 'Ragging');
    await user.selectOptions(within(dialog).getByLabelText(/^Committee/), 'c-rag');
    await user.click(within(dialog).getByRole('button', { name: 'Create Category' }));

    expect(
      await within(dialog).findByText('A category with this name already exists.')
    ).toBeInTheDocument();
  });

  it('[AC-3][AC-5] edits a category and locks its committee', async () => {
    adminApi.updateCategory.mockResolvedValue({
      ...ACADEMIC_CATEGORY,
      defaultPriority: 'HIGH',
      description: 'Updated description.',
    });

    const user = userEvent.setup();
    render(<CategoriesPanel />);
    await screen.findByText('Academic/Exam');

    const row = screen.getByText('Academic/Exam').closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Edit' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue('Academic/Exam');
    // BE-05's PATCH does not accept committeeId, so the mapping is read-only.
    expect(within(dialog).getByLabelText(/^Committee/)).toBeDisabled();

    await user.selectOptions(within(dialog).getByLabelText('Default Priority'), 'HIGH');
    await user.clear(within(dialog).getByLabelText(/^Description/));
    await user.type(within(dialog).getByLabelText(/^Description/), 'Updated description.');
    await user.click(within(dialog).getByRole('button', { name: 'Save Changes' }));

    await waitFor(() =>
      expect(adminApi.updateCategory).toHaveBeenCalledWith('cat-acad', {
        name: 'Academic/Exam',
        defaultPriority: 'HIGH',
        description: 'Updated description.',
      })
    );
    expect(await screen.findByText('Academic/Exam updated.')).toBeInTheDocument();
  });

  it('[AC-3][AC-5] toggles active status after confirmation and updates the row immediately', async () => {
    adminApi.updateCategory.mockResolvedValue({ ...ACADEMIC_CATEGORY, isActive: false });

    const user = userEvent.setup();
    render(<CategoriesPanel />);
    await screen.findByText('Academic/Exam');

    const row = screen.getByText('Academic/Exam').closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Deactivate' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/will stop appearing on the grievance form/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));

    await waitFor(() =>
      expect(adminApi.updateCategory).toHaveBeenCalledWith('cat-acad', { isActive: false })
    );
    expect(await screen.findByText('Academic/Exam is now inactive.')).toBeInTheDocument();

    const updatedRow = screen.getByText('Academic/Exam').closest('tr');
    expect(within(updatedRow).getByText('Inactive')).toBeInTheDocument();
    expect(within(updatedRow).getByRole('button', { name: 'Activate' })).toBeInTheDocument();
  });

  it('[AC-4] offers no committee create/edit UI because committees are seed-managed (D-12)', async () => {
    const user = userEvent.setup();
    render(<CategoriesPanel />);
    await screen.findByText('Academic/Exam');

    expect(screen.queryByRole('button', { name: /committee/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '+ Create Category' }));
    const dialog = screen.getByRole('dialog');

    // The dialog only maps a category to an existing committee via a select.
    const committeeSelect = within(dialog).getByLabelText(/^Committee/);
    expect(committeeSelect.tagName).toBe('SELECT');
    expect(within(committeeSelect).getAllByRole('option')).toHaveLength(COMMITTEES.length + 1);
    expect(within(dialog).queryByLabelText(/committee name/i)).not.toBeInTheDocument();
  });
});
