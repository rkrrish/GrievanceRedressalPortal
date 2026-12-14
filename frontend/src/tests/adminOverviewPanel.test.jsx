import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OverviewPanel from '../pages/admin/panels/OverviewPanel';
import adminApi from '../api/admin.api';
import kpiStyles from '../components/ui/KpiCard.module.css';

vi.mock('../api/admin.api');

const STATS = {
  tickets: {
    total: 12,
    byStatus: {
      OPEN: 2,
      UNDER_REVIEW: 1,
      ASSIGNED: 1,
      IN_PROGRESS: 2,
      WAITING_FOR_INFORMATION: 1,
      RESOLVED: 3,
      CLOSED: 2,
      REOPENED: 0,
    },
    byPriority: { LOW: 1, MEDIUM: 5, HIGH: 4, URGENT: 2 },
    byCommittee: [
      {
        committeeId: 'c-acad',
        code: 'COMM_ACAD',
        name: 'Academic & Examination Committee',
        count: 6,
      },
      { committeeId: 'c-gen', code: 'COMM_GEN', name: 'General Grievance Committee', count: 4 },
      { committeeId: 'c-rag', code: 'COMM_RAG', name: 'Ragging Committee', count: 1 },
      { committeeId: 'c-acc', code: 'COMM_ACC', name: 'Accounts Committee', count: 1 },
    ],
  },
  users: {
    active: 9,
    inactive: 2,
    byRole: {
      ADMIN: 1,
      STUDENT: 5,
      FACULTY_STAFF: 2,
      COMMITTEE_STUDENT: 2,
      COMMITTEE_FACULTY: 1,
    },
  },
};

function apiError(code, message = 'The request failed.') {
  return { response: { status: 403, data: { success: false, error: { code, message } } } };
}

beforeEach(() => {
  adminApi.stats.mockResolvedValue(STATS);
});

describe('Admin overview panel (FE-11)', () => {
  it('[AC-4] maps AdminStats onto exactly four KPI cards', async () => {
    render(<OverviewPanel />);

    expect(await screen.findByText('Total Grievances')).toBeInTheDocument();

    // 12 total; 7 open (not RESOLVED/CLOSED); 5 resolved or closed; 9 active users.
    const cards = [
      ['Total Grievances', '12'],
      ['Open / In-Progress', '7'],
      ['Resolved / Closed', '5'],
      ['Active Users', '9'],
    ];
    for (const [label, value] of cards) {
      expect(screen.getByText(label).parentElement).toHaveTextContent(value);
    }
    expect(document.querySelectorAll(`.${kpiStyles.card}`)).toHaveLength(4);

    // Aggregate-only: no ticket content is displayed (D-12).
    expect(screen.queryByText(/GRV-/)).not.toBeInTheDocument();
  });

  it('[AC-4] renders the per-status and per-committee aggregate tables', async () => {
    render(<OverviewPanel />);
    await screen.findByText('Grievances by Status');

    const statusRegion = screen.getByRole('region', { name: 'Grievances by status' });
    expect(within(statusRegion).getByText('Waiting for Information')).toBeInTheDocument();
    expect(within(statusRegion).getByText('Reopened')).toBeInTheDocument();
    expect(within(statusRegion).getByText('Resolved')).toBeInTheDocument();

    const committeeRegion = screen.getByRole('region', { name: 'Grievances by committee' });
    const academicRow = within(committeeRegion)
      .getByText('Academic & Examination Committee')
      .closest('tr');
    expect(within(academicRow).getByText('COMM_ACAD')).toBeInTheDocument();
    expect(within(academicRow).getByText('6')).toBeInTheDocument();
  });

  it('[AC-5] shows the loading spinner, then an error with a working retry', async () => {
    adminApi.stats.mockRejectedValueOnce(apiError('RBAC_FORBIDDEN', 'You do not have permission.'));

    const user = userEvent.setup();
    render(<OverviewPanel />);

    expect(screen.getByText('Loading system statistics…')).toBeInTheDocument();
    expect(await screen.findByText('You do not have permission.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Total Grievances')).toBeInTheDocument();
  });
});
