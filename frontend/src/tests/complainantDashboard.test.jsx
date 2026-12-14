import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ComplainantDashboard from '../pages/complainant/ComplainantDashboard';
import ticketsApi from '../api/tickets.api';

vi.mock('../api/tickets.api');

const SUMMARY = {
  total: 8,
  byStatus: {
    OPEN: 1,
    UNDER_REVIEW: 1,
    ASSIGNED: 1,
    IN_PROGRESS: 1,
    WAITING_FOR_INFORMATION: 1,
    RESOLVED: 2,
    CLOSED: 1,
    REOPENED: 1,
  },
  unassigned: 3,
};

const TICKETS = [
  {
    id: 't-14',
    ticketNumber: 'GRV-2026-00014',
    subject: 'Lab attendance mismatch',
    category: { id: 'cat-1', name: 'Academic/Exam' },
    committee: { id: 'comm-1', code: 'COMM_ACAD', name: 'Academic & Examination Committee' },
    status: 'OPEN',
    priority: 'MEDIUM',
    assignee: null,
    createdAt: '2026-12-10T04:30:00.000Z',
    updatedAt: '2026-12-11T04:30:00.000Z',
    lastActivityAt: '2026-12-11T04:30:00.000Z',
  },
  {
    id: 't-09',
    ticketNumber: 'GRV-2026-00009',
    subject: 'Caution deposit delay',
    category: { id: 'cat-4', name: 'Accounts' },
    committee: { id: 'comm-4', code: 'COMM_ACC', name: 'Accounts & Finance Committee' },
    status: 'WAITING_FOR_INFORMATION',
    priority: 'MEDIUM',
    assignee: null,
    createdAt: '2026-12-09T04:30:00.000Z',
    updatedAt: '2026-12-10T04:30:00.000Z',
    lastActivityAt: '2026-12-10T04:30:00.000Z',
  },
];

const LIST_META = { page: 1, limit: 10, total: 2, totalPages: 3 };

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route path="/dashboard" element={<ComplainantDashboard />} />
        <Route path="/tickets/new" element={<div>New grievance form</div>} />
      </Routes>
    </MemoryRouter>
  );
}

/** The KPI card's value is the last child of the label's card container. */
function kpiValue(label) {
  const summary = screen.getByRole('region', { name: 'Grievance summary' });
  return within(summary).getByText(label).parentElement.lastElementChild.textContent;
}

beforeEach(() => {
  ticketsApi.summary.mockResolvedValue(SUMMARY);
  ticketsApi.list.mockResolvedValue({ items: TICKETS, meta: LIST_META });
});

describe('Complainant dashboard (FE-02)', () => {
  it('[AC-1] maps the summary counts onto the four KPI cards', async () => {
    renderDashboard();

    await screen.findByText('GRV-2026-00014');

    expect(kpiValue('Total Submitted')).toBe('08');
    // OPEN 1 + UNDER_REVIEW 1 + ASSIGNED 1 + IN_PROGRESS 1 + REOPENED 1
    expect(kpiValue('Open / In Review')).toBe('05');
    expect(kpiValue('Awaiting Reply')).toBe('01');
    // RESOLVED 2 + CLOSED 1
    expect(kpiValue('Resolved')).toBe('03');
  });

  it('[AC-1] surfaces a summary failure without hiding the table', async () => {
    ticketsApi.summary.mockRejectedValue({
      response: { data: { error: { code: 'X', message: 'Summary unavailable.' } } },
    });

    renderDashboard();

    expect(await screen.findByText('Summary unavailable.')).toBeInTheDocument();
    expect(await screen.findByText('GRV-2026-00014')).toBeInTheDocument();
  });

  it('[AC-2] toggles Active | Resolved into the scope param and resets to page 1', async () => {
    const user = userEvent.setup();
    renderDashboard();
    await screen.findByText('GRV-2026-00014');

    expect(ticketsApi.list).toHaveBeenCalledWith({ scope: 'active', limit: 10, page: 1 });

    await user.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() =>
      expect(ticketsApi.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ scope: 'active', page: 2 })
      )
    );

    await user.click(screen.getByRole('button', { name: 'Resolved' }));
    await waitFor(() =>
      expect(ticketsApi.list).toHaveBeenLastCalledWith({ scope: 'resolved', limit: 10, page: 1 })
    );
  });

  it('[AC-2] renders at most six columns and links every row to its detail page', async () => {
    renderDashboard();
    await screen.findByText('GRV-2026-00014');

    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers).toEqual(['Ticket ID', 'Subject', 'Category', 'Status', 'Updated', 'View']);
    expect(headers.length).toBeLessThanOrEqual(6);

    expect(screen.getByText('Academic/Exam')).toBeInTheDocument();
    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View GRV-2026-00014' })).toHaveAttribute(
      'href',
      '/tickets/t-14'
    );
  });

  it('[AC-2] shows the scope-specific empty state', async () => {
    ticketsApi.list.mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });

    const user = userEvent.setup();
    renderDashboard();

    expect(await screen.findByText('No active grievances.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Resolved' }));
    expect(await screen.findByText('No resolved or closed grievances.')).toBeInTheDocument();
  });

  it('[AC-2] shows a loading state, then an error state with a working retry', async () => {
    ticketsApi.list.mockRejectedValueOnce({
      response: { data: { error: { code: 'X', message: 'Grievances unavailable.' } } },
    });

    renderDashboard();
    expect(screen.getByText('Loading grievances…')).toBeInTheDocument();

    expect(await screen.findByText('Grievances unavailable.')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Try Again' }));

    expect(await screen.findByText('GRV-2026-00014')).toBeInTheDocument();
  });

  it('[AC-3] navigates to the new-grievance form from the header CTA', async () => {
    const user = userEvent.setup();
    renderDashboard();
    await screen.findByText('GRV-2026-00014');

    await user.click(screen.getByRole('button', { name: '+ Submit New Grievance' }));

    expect(await screen.findByText('New grievance form')).toBeInTheDocument();
  });

  it('[AC-9] keeps exactly one subtitle on the page', () => {
    renderDashboard();

    expect(document.querySelectorAll('.page-subtitle')).toHaveLength(1);
  });
});
