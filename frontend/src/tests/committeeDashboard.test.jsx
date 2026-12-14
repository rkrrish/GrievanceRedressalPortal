import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import App from '../App';
import CommitteeDashboard from '../pages/committee/CommitteeDashboard';
import { AUTH_USER_KEY, AuthProvider } from '../context/AuthContext';
import catalogApi from '../api/catalog.api';
import ticketsApi from '../api/tickets.api';
import { ROLES } from '../constants/roles';
import styles from '../pages/committee/CommitteeDashboard.module.css';

vi.mock('../api/catalog.api');
vi.mock('../api/tickets.api');

const COMMITTEES = [
  { id: 'c-acad', code: 'COMM_ACAD', name: 'Academic & Examination Committee' },
  { id: 'c-gen', code: 'COMM_GEN', name: 'General Grievance Committee' },
];

const STUDENT_MEMBER = {
  id: 'u-cs',
  name: 'Sana Student',
  email: 'sana@cw0.edu',
  role: ROLES.COMMITTEE_STUDENT,
  designation: 'Student Member',
  department: 'CSE',
  institutionalId: 'CS-1',
  phone: '9000000001',
  committeeIds: ['c-acad'],
  mustChangePassword: false,
};

const FACULTY_MEMBER = {
  ...STUDENT_MEMBER,
  id: 'u-cf',
  name: 'Prof. Rao',
  email: 'rao@cw0.edu',
  role: ROLES.COMMITTEE_FACULTY,
  designation: 'Professor',
};

const MULTI_MEMBER = {
  ...STUDENT_MEMBER,
  id: 'u-multi',
  committeeIds: ['c-acad', 'c-gen'],
};

/** Deliberately leaky payload: the UI must only ever read name + designation. */
const TICKET = {
  id: 't-1',
  ticketNumber: 'GRV-2026-00014',
  subject: 'Exam paper recheck',
  category: { id: 'cat-1', name: 'Academic/Exam' },
  committee: { id: 'c-acad', code: 'COMM_ACAD', name: 'Academic & Examination Committee' },
  status: 'OPEN',
  priority: 'HIGH',
  complainant: {
    name: 'Aarav S.',
    designation: 'Student',
    id: 'u-9',
    email: 'aarav@cw0.edu',
    phone: '9999999999',
    department: 'CSE',
    institutionalId: 'S-9',
  },
  assignee: null,
  createdAt: '2026-12-01T05:00:00.000Z',
  updatedAt: '2026-12-02T05:00:00.000Z',
  lastActivityAt: '2026-12-03T05:00:00.000Z',
};

const SUMMARY = {
  total: 26,
  byStatus: {
    OPEN: 3,
    UNDER_REVIEW: 0,
    ASSIGNED: 2,
    IN_PROGRESS: 3,
    WAITING_FOR_INFORMATION: 2,
    RESOLVED: 18,
    CLOSED: 0,
    REOPENED: 0,
  },
  unassigned: 3,
};

const TABLE_HEADERS = ['Ticket ID', 'Subject', 'Complainant', 'Priority', 'Status', 'Updated'];

function renderDashboard({ user = STUDENT_MEMBER, path = '/committee' } = {}) {
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));

  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/committee" element={<CommitteeDashboard />} />
          <Route path="/committee/assigned" element={<CommitteeDashboard />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

function renderApp({ user = STUDENT_MEMBER, path = '/committee' } = {}) {
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));

  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
}

function apiError(code, message) {
  return { response: { status: 403, data: { success: false, error: { code, message } } } };
}

beforeEach(() => {
  catalogApi.listCommittees.mockResolvedValue(COMMITTEES);
  ticketsApi.getTicketSummary.mockResolvedValue(SUMMARY);
  ticketsApi.listTickets.mockResolvedValue({
    items: [TICKET],
    meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
  });
});

afterEach(() => {
  sessionStorage.clear();
});

describe('Committee dashboard (FE-03)', () => {
  it('[AC-1] renders the committee name in the title and exactly one subtitle', async () => {
    renderDashboard();

    expect(
      await screen.findByRole('heading', {
        name: 'Committee Redressal Queue — Academic & Examination Committee',
      })
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Review, investigate, and resolve/)).toHaveLength(1);
  });

  it('[AC-1] hides the committee switcher for one committee and shows it for multi-committee members', async () => {
    const singles = renderDashboard();
    expect(await screen.findByText('GRV-2026-00014')).toBeInTheDocument();
    expect(screen.queryByLabelText('Committee')).not.toBeInTheDocument();
    singles.unmount();

    renderDashboard({ user: MULTI_MEMBER });
    const switcher = await screen.findByLabelText('Committee');
    await screen.findByRole('option', { name: 'General Grievance Committee' });
    expect(switcher).toBeInTheDocument();
    expect(within(switcher).getAllByRole('option')).toHaveLength(2);
  });

  it('[AC-2] derives the four KPI cards from the scoped summary endpoint', async () => {
    renderDashboard();

    const kpis = await screen.findByRole('region', { name: 'Queue summary' });
    await waitFor(() => expect(within(kpis).getByText('Unassigned')).toBeInTheDocument());

    const card = (label) => within(kpis).getByText(label).closest('div');
    expect(within(card('Unassigned')).getByText('3')).toBeInTheDocument();
    expect(within(card('In Progress')).getByText('5')).toBeInTheDocument();
    expect(within(card('Waiting on User')).getByText('2')).toBeInTheDocument();
    expect(within(card('Resolved')).getByText('18')).toBeInTheDocument();
    expect(ticketsApi.getTicketSummary).toHaveBeenCalledWith({ committeeId: 'c-acad' });
  });

  it('[AC-3] maps Status, Priority and the case scope onto server-side query params', async () => {
    const user = userEvent.setup();
    renderDashboard();
    await screen.findByText('GRV-2026-00014');

    await user.selectOptions(screen.getByLabelText('Status'), 'IN_PROGRESS');
    await waitFor(() =>
      expect(ticketsApi.listTickets).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'IN_PROGRESS', page: 1 })
      )
    );

    await user.selectOptions(screen.getByLabelText('Priority'), 'HIGH');
    await waitFor(() =>
      expect(ticketsApi.listTickets).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'IN_PROGRESS', priority: 'HIGH', page: 1 })
      )
    );

    await user.click(screen.getByRole('button', { name: 'My Cases' }));
    await waitFor(() =>
      expect(ticketsApi.listTickets).toHaveBeenLastCalledWith(
        expect.objectContaining({ assignedToMe: 'true', page: 1 })
      )
    );
  });

  it('[AC-3] resets to page 1 when a filter changes', async () => {
    ticketsApi.listTickets.mockResolvedValue({
      items: [TICKET],
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });

    const user = userEvent.setup();
    renderDashboard();
    await screen.findByText('GRV-2026-00014');

    await user.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() =>
      expect(ticketsApi.listTickets).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }))
    );

    await user.selectOptions(screen.getByLabelText('Status'), 'OPEN');
    await waitFor(() =>
      expect(ticketsApi.listTickets).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, status: 'OPEN' })
      )
    );
  });

  it('[AC-4] renders at most six columns, links each ticket, and formats the complainant', async () => {
    renderDashboard();
    await screen.findByText('GRV-2026-00014');

    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers).toEqual(TABLE_HEADERS);
    expect(headers.length).toBeLessThanOrEqual(6);

    expect(screen.getByRole('link', { name: 'GRV-2026-00014' })).toHaveAttribute(
      'href',
      '/tickets/t-1'
    );
    expect(screen.getByText('Aarav S. (Student)')).toBeInTheDocument();
  });

  it('[AC-4] renders only name and designation for COMMITTEE_STUDENT payloads with extra fields', async () => {
    renderDashboard();
    await screen.findByText('Aarav S. (Student)');

    for (const hidden of ['aarav@cw0.edu', '9999999999', 'CSE', 'S-9', 'u-9']) {
      expect(screen.queryByText(hidden)).not.toBeInTheDocument();
    }
  });

  it('[AC-5] gives COMMITTEE_FACULTY the same six columns', async () => {
    renderDashboard({ user: FACULTY_MEMBER });
    await screen.findByText('GRV-2026-00014');

    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers).toEqual(TABLE_HEADERS);
    expect(headers.length).toBeLessThanOrEqual(6);
  });

  it('[AC-6] marks urgent priorities with the crimson accent text', async () => {
    ticketsApi.listTickets.mockResolvedValue({
      items: [{ ...TICKET, id: 't-urgent', ticketNumber: 'GRV-2026-00020', priority: 'URGENT' }],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    renderDashboard();

    const urgent = await screen.findByRole('cell', { name: 'Urgent' });
    expect(urgent.firstChild).toHaveClass(styles.urgent);
  });

  it('[AC-7] shows a loading state, then an empty state', async () => {
    let resolveList;
    ticketsApi.listTickets.mockReturnValue(
      new Promise((resolve) => {
        resolveList = resolve;
      })
    );

    renderDashboard();
    expect(await screen.findByText('Loading tickets…')).toBeInTheDocument();

    resolveList({ items: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } });
    expect(await screen.findByText('No tickets match these filters.')).toBeInTheDocument();
  });

  it('[AC-7] shows the server error message when the queue request fails', async () => {
    ticketsApi.listTickets.mockRejectedValue(
      apiError('RBAC_FORBIDDEN', 'You do not have access to this resource.')
    );

    renderDashboard();

    expect(
      await screen.findByText('You do not have access to this resource.')
    ).toBeInTheDocument();
  });

  it('[AC-7] requests the next page from the pagination bar', async () => {
    ticketsApi.listTickets.mockResolvedValue({
      items: [TICKET],
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });

    const user = userEvent.setup();
    renderDashboard();
    await screen.findByText('GRV-2026-00014');

    await user.click(screen.getByRole('button', { name: /next/i }));

    await waitFor(() =>
      expect(ticketsApi.listTickets).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }))
    );
  });

  it('[AC-8] presets assignedToMe only on the /committee/assigned route', async () => {
    const allCases = renderDashboard({ path: '/committee' });
    await screen.findByText('GRV-2026-00014');
    expect(ticketsApi.listTickets.mock.lastCall[0]).not.toHaveProperty('assignedToMe');
    allCases.unmount();

    renderDashboard({ path: '/committee/assigned' });
    await screen.findByText('GRV-2026-00014');
    expect(ticketsApi.listTickets.mock.lastCall[0]).toEqual(
      expect.objectContaining({ assignedToMe: 'true', page: 1 })
    );
    expect(screen.getByRole('button', { name: 'My Cases' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('[AC-8] switches committees and refetches the summary and queue with the new committeeId', async () => {
    const user = userEvent.setup();
    renderDashboard({ user: MULTI_MEMBER });

    const switcher = await screen.findByLabelText('Committee');
    await screen.findByRole('option', { name: 'General Grievance Committee' });
    await user.selectOptions(switcher, 'c-gen');

    await waitFor(() =>
      expect(ticketsApi.listTickets).toHaveBeenLastCalledWith(
        expect.objectContaining({ committeeId: 'c-gen', page: 1 })
      )
    );
    expect(ticketsApi.getTicketSummary).toHaveBeenLastCalledWith({ committeeId: 'c-gen' });
    expect(
      await screen.findByRole('heading', {
        name: 'Committee Redressal Queue — General Grievance Committee',
      })
    ).toBeInTheDocument();
  });

  it('[AC-8] wires both /committee routes through App', async () => {
    const allCases = renderApp({ path: '/committee' });
    expect(
      await screen.findByRole('heading', {
        name: 'Committee Redressal Queue — Academic & Examination Committee',
      })
    ).toBeInTheDocument();
    allCases.unmount();

    renderApp({ path: '/committee/assigned' });
    expect(await screen.findByRole('button', { name: 'My Cases' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});
