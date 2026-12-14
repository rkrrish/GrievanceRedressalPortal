import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import App from '../App';
import ticketsApi from '../api/tickets.api';
import accentStyles from '../components/ui/AccentCard.module.css';
import { ROLES } from '../constants/roles';
import { AUTH_USER_KEY, AuthProvider } from '../context/AuthContext';
import useTicket from '../hooks/useTicket';
import GrievanceDetailPage from '../pages/shared/GrievanceDetailPage';
import layoutCss from '../pages/shared/GrievanceDetailPage.module.css?raw';
import { formatDate } from '../utils/formatDate';

vi.mock('../api/tickets.api');

const STUDENT = {
  id: 'u-student',
  name: 'Asha Rao',
  email: 'asha@cw0.edu',
  role: ROLES.STUDENT,
  designation: 'Student',
  committeeIds: [],
  mustChangePassword: false,
};

const COMMITTEE_STUDENT = {
  ...STUDENT,
  id: 'u-cs',
  name: 'Sana Student',
  email: 'sana@cw0.edu',
  role: ROLES.COMMITTEE_STUDENT,
  designation: 'Student Member',
  committeeIds: ['c-acad'],
};

const COMMITTEE_FACULTY = {
  ...COMMITTEE_STUDENT,
  id: 'u-cf',
  name: 'Prof. Rao',
  email: 'rao@cw0.edu',
  role: ROLES.COMMITTEE_FACULTY,
  designation: 'Professor',
};

const ADMIN = {
  ...STUDENT,
  id: 'u-admin',
  name: 'Adi Admin',
  email: 'admin@cw0.edu',
  role: ROLES.ADMIN,
};

const BASE_TICKET = {
  id: 't-1',
  ticketNumber: 'GRV-2026-00014',
  subject: 'Exam paper recheck',
  category: { id: 'cat-1', name: 'Academic/Exam' },
  committee: { id: 'c-acad', code: 'COMM_ACAD', name: 'Academic & Examination Committee' },
  status: 'IN_PROGRESS',
  priority: 'HIGH',
  complainant: { name: 'Aarav S.', designation: 'Student' },
  assignee: {
    id: 'u-cf',
    name: 'Prof. Rao',
    designation: 'Professor',
    role: ROLES.COMMITTEE_FACULTY,
  },
  createdAt: '2026-12-01T05:00:00.000Z',
  updatedAt: '2026-12-02T05:00:00.000Z',
  lastActivityAt: '2026-12-03T05:00:00.000Z',
  description: 'Marks were not updated after recheck.',
  resolution: null,
  closedAt: null,
  reopenCount: 0,
  feedback: null,
  attachments: [],
  actions: {
    allowedTransitions: [],
    canAssign: false,
    canChangePriority: false,
    canPostPublicReply: true,
    canPostInternalNote: false,
    canUploadAttachment: true,
    canSubmitFeedback: false,
  },
};

const FACULTY_TICKET = {
  ...BASE_TICKET,
  complainant: {
    name: 'Aarav S.',
    designation: 'Student',
    id: 'u-9',
    email: 'aarav@cw0.edu',
    phone: '9999999999',
    department: 'CSE',
    institutionalId: 'S-9',
  },
};

const HISTORY = [
  {
    type: 'STATUS_CHANGE',
    at: '2026-12-01T05:00:00.000Z',
    actor: { name: 'Aarav S.', designation: 'Student', role: ROLES.STUDENT },
    fromStatus: null,
    toStatus: 'OPEN',
    reason: null,
  },
  {
    type: 'ASSIGNMENT',
    at: '2026-12-02T06:00:00.000Z',
    actor: { name: 'Prof. Rao', designation: 'Professor', role: ROLES.COMMITTEE_FACULTY },
    assignedTo: { name: 'Prof. Rao', designation: 'Professor', role: ROLES.COMMITTEE_FACULTY },
    note: 'Please investigate.',
  },
  {
    type: 'STATUS_CHANGE',
    at: '2026-12-03T07:00:00.000Z',
    actor: { name: 'System', role: 'SYSTEM' },
    fromStatus: 'RESOLVED',
    toStatus: 'CLOSED',
    reason: 'Auto-closed after reopen window',
  },
];

function apiError(status, code, message) {
  return { response: { status, data: { success: false, error: { code, message } } } };
}

function renderPage({ user = STUDENT, state = undefined } = {}) {
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));

  return render(
    <MemoryRouter initialEntries={[{ pathname: '/tickets/t-1', state }]}>
      <AuthProvider>
        <Routes>
          <Route path="/tickets/:ticketId" element={<GrievanceDetailPage />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

function renderApp(path = '/tickets/t-1') {
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(STUDENT));

  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
}

function metaPanel() {
  return screen.getByRole('heading', { name: 'Case Metadata' }).closest('section');
}

beforeEach(() => {
  ticketsApi.get.mockResolvedValue(BASE_TICKET);
  ticketsApi.history.mockResolvedValue({
    items: HISTORY,
    meta: { page: 1, limit: 50, total: HISTORY.length, totalPages: 1 },
  });
});

afterEach(() => {
  sessionStorage.clear();
});

describe('Grievance detail (FE-04)', () => {
  it('[AC-1] renders the back link and the GRV title', async () => {
    renderPage();

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'GRV-2026-00014: Exam paper recheck',
      })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to List/ })).toHaveAttribute(
      'href',
      '/dashboard'
    );
  });

  it('[AC-1] renders the post-submit flash banner from router state', async () => {
    renderPage({
      state: { flash: { variant: 'success', message: 'Grievance GRV-2026-00014 submitted.' } },
    });

    expect(await screen.findByText('Grievance GRV-2026-00014 submitted.')).toBeInTheDocument();
  });

  it('[AC-1] is wired into the /tickets/:ticketId route', async () => {
    renderApp();

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'GRV-2026-00014: Exam paper recheck',
      })
    ).toBeInTheDocument();
    expect(screen.queryByText('Coming in FE-04.')).not.toBeInTheDocument();
  });

  it('[AC-2] renders category, status, complainant and description', async () => {
    renderPage({ user: COMMITTEE_STUDENT });
    await screen.findByRole('heading', { level: 1 });

    expect(screen.getByText('Academic/Exam')).toBeInTheDocument();
    expect(screen.getAllByText('In Progress').length).toBeGreaterThan(0);
    expect(screen.getByText('Aarav S. (Student)')).toBeInTheDocument();
    expect(screen.getByText('Marks were not updated after recheck.')).toBeInTheDocument();
  });

  it('[AC-2] switches the details card accent to crimson for URGENT tickets', async () => {
    ticketsApi.get.mockResolvedValue({ ...BASE_TICKET, priority: 'URGENT' });
    renderPage();

    const category = await screen.findByText('Academic/Exam');
    expect(category.closest('section')).toHaveClass(accentStyles.urgent);
  });

  it('[AC-2] shows the full complainant profile block for COMMITTEE_FACULTY only when present', async () => {
    ticketsApi.get.mockResolvedValue(FACULTY_TICKET);
    const first = renderPage({ user: COMMITTEE_FACULTY });

    expect(await screen.findByText('Complainant Details')).toBeInTheDocument();
    expect(screen.getByText('aarav@cw0.edu')).toBeInTheDocument();
    expect(screen.getByText('9999999999')).toBeInTheDocument();
    expect(screen.getByText('CSE')).toBeInTheDocument();
    expect(screen.getByText('S-9')).toBeInTheDocument();
    first.unmount();

    ticketsApi.get.mockResolvedValue({
      ...FACULTY_TICKET,
      complainant: { ...FACULTY_TICKET.complainant, phone: null },
    });
    renderPage({ user: COMMITTEE_FACULTY });

    expect(await screen.findByText('aarav@cw0.edu')).toBeInTheDocument();
    expect(screen.queryByText('Phone')).not.toBeInTheDocument();
  });

  it('[AC-2] shows the Official Resolution callout only when a resolution exists', async () => {
    const unresolved = renderPage();
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText('Official Resolution')).not.toBeInTheDocument();
    unresolved.unmount();

    const resolvedAt = '2026-12-10T05:00:00.000Z';
    ticketsApi.get.mockResolvedValue({
      ...BASE_TICKET,
      status: 'RESOLVED',
      resolution: {
        summary: 'Marks corrected after recheck.',
        resolvedBy: { name: 'Prof. Rao', designation: 'Professor', role: ROLES.COMMITTEE_FACULTY },
        resolvedAt,
      },
    });
    renderPage();

    expect(await screen.findByText('Official Resolution')).toBeInTheDocument();
    expect(screen.getByText('Marks corrected after recheck.')).toBeInTheDocument();
    expect(screen.getByText(/Resolved by Prof\. Rao \(Professor\)/)).toHaveTextContent(
      formatDate(resolvedAt)
    );
  });

  it('[AC-3] renders status, priority, assignee, reopen count and feedback', async () => {
    ticketsApi.get.mockResolvedValue({
      ...BASE_TICKET,
      reopenCount: 2,
      feedback: {
        rating: 4,
        comment: 'Helpful response.',
        submittedAt: '2026-12-11T05:00:00.000Z',
      },
    });
    renderPage();
    await screen.findByRole('heading', { level: 1 });

    const meta = metaPanel();
    expect(within(meta).getByText('Current Status')).toBeInTheDocument();
    expect(within(meta).getByText('High')).toBeInTheDocument();
    expect(within(meta).getByText('Prof. Rao (Professor)')).toBeInTheDocument();
    expect(within(meta).getByText('Reopen Count')).toBeInTheDocument();
    expect(within(meta).getByText('2')).toBeInTheDocument();
    expect(within(meta).getByText('Feedback')).toBeInTheDocument();
    expect(within(meta).getByText('4/5')).toBeInTheDocument();
    expect(within(meta).getByText('Helpful response.')).toBeInTheDocument();
  });

  it('[AC-3] shows Unassigned and hides reopen/feedback when absent', async () => {
    ticketsApi.get.mockResolvedValue({ ...BASE_TICKET, assignee: null });
    renderPage();
    await screen.findByRole('heading', { level: 1 });

    const meta = metaPanel();
    expect(within(meta).getByText('Unassigned')).toBeInTheDocument();
    expect(within(meta).queryByText('Reopen Count')).not.toBeInTheDocument();
    expect(within(meta).queryByText('Feedback')).not.toBeInTheDocument();
  });

  it('[AC-4] lists STATUS_CHANGE and ASSIGNMENT entries chronologically with IST times and the System actor', async () => {
    ticketsApi.history.mockResolvedValue({
      items: [HISTORY[2], HISTORY[0], HISTORY[1]],
      meta: { page: 1, limit: 50, total: 3, totalPages: 1 },
    });
    renderPage();

    const list = await screen.findByRole('list', { name: 'Activity timeline' });
    const items = within(list).getAllByRole('listitem');

    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Created as Open');
    expect(items[1]).toHaveTextContent('Assigned to Prof. Rao (Professor)');
    expect(items[1]).toHaveTextContent('Please investigate.');
    expect(items[2]).toHaveTextContent('Moved to Closed');
    expect(items[2]).toHaveTextContent('System');
    expect(items[2]).toHaveTextContent(formatDate('2026-12-03T07:00:00.000Z'));
    expect(items[2].querySelector('time')).toHaveAttribute('dateTime', '2026-12-03T07:00:00.000Z');
  });

  it('[AC-5] gives ADMIN the friendly not-available state without ticket content', async () => {
    ticketsApi.get.mockRejectedValue(
      apiError(403, 'RBAC_FORBIDDEN', 'You do not have access to this resource.')
    );
    renderPage({ user: ADMIN });

    expect(
      await screen.findByRole('heading', { name: 'Not available for your role' })
    ).toBeInTheDocument();
    expect(screen.queryByText('Case Metadata')).not.toBeInTheDocument();
    expect(screen.queryByText('Description')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try Again' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to List/ })).toHaveAttribute(
      'href',
      '/admin/overview'
    );
  });

  it('[AC-6] handles a 403 from another committee and a 404 ticket', async () => {
    ticketsApi.get.mockRejectedValue(
      apiError(403, 'RBAC_FORBIDDEN', 'You do not have access to this resource.')
    );
    const forbidden = renderPage({ user: COMMITTEE_STUDENT });

    expect(
      await screen.findByRole('heading', { name: 'You do not have access to this grievance' })
    ).toBeInTheDocument();
    expect(screen.getByText('You do not have access to this resource.')).toBeInTheDocument();
    forbidden.unmount();

    ticketsApi.get.mockRejectedValue(apiError(404, 'RESOURCE_NOT_FOUND', 'Ticket not found.'));
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Grievance not found' })).toBeInTheDocument();
  });

  it('[AC-6] shows a loading skeleton before the ticket arrives', async () => {
    let resolveTicket;
    ticketsApi.get.mockReturnValue(
      new Promise((resolve) => {
        resolveTicket = resolve;
      })
    );
    renderPage();

    expect(screen.getByRole('status', { name: 'Loading grievance' })).toBeInTheDocument();

    resolveTicket(BASE_TICKET);
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'GRV-2026-00014: Exam paper recheck',
      })
    ).toBeInTheDocument();
  });

  it('[AC-6] reload() replaces the ticket without stale data', async () => {
    ticketsApi.get
      .mockResolvedValueOnce({ ...BASE_TICKET, status: 'OPEN' })
      .mockResolvedValueOnce({ ...BASE_TICKET, status: 'RESOLVED' });

    function TicketProbe() {
      const { ticket, reload } = useTicket('t-1');
      return (
        <div>
          <span data-testid="probe-status">{ticket?.status ?? 'loading'}</span>
          <button type="button" onClick={reload}>
            Reload
          </button>
        </div>
      );
    }

    const user = userEvent.setup();
    render(<TicketProbe />);

    expect(await screen.findByText('OPEN')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reload' }));

    expect(await screen.findByText('RESOLVED')).toBeInTheDocument();
    expect(screen.queryByText('OPEN')).not.toBeInTheDocument();
  });

  it('[AC-7] collapses the 65/35 workspace to one column below 900px', () => {
    expect(layoutCss).toMatch(/grid-template-columns:\s*minmax\(0,\s*65fr\)\s*minmax\(0,\s*35fr\)/);
    expect(layoutCss).toMatch(
      /@media\s*\(max-width:\s*900px\)\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/
    );
  });

  it('[AC-8] renders per role fixture with the role-correct back link', async () => {
    const cases = [
      { user: STUDENT, href: '/dashboard' },
      { user: COMMITTEE_STUDENT, href: '/committee' },
      { user: COMMITTEE_FACULTY, href: '/committee' },
    ];

    for (const item of cases) {
      const view = renderPage({ user: item.user });
      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: 'GRV-2026-00014: Exam paper recheck',
        })
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Back to List/ })).toHaveAttribute('href', item.href);
      view.unmount();
    }
  });

  it('[AC-8] never renders complainant contact fields for COMMITTEE_STUDENT payloads', async () => {
    ticketsApi.get.mockResolvedValue(FACULTY_TICKET);
    renderPage({ user: COMMITTEE_STUDENT });

    expect(await screen.findByText('Aarav S. (Student)')).toBeInTheDocument();
    expect(screen.queryByText('Complainant Details')).not.toBeInTheDocument();
    expect(screen.queryByText('aarav@cw0.edu')).not.toBeInTheDocument();
    expect(screen.queryByText('9999999999')).not.toBeInTheDocument();
  });
});
