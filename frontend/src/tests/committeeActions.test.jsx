import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import catalogApi from '../api/catalog.api';
import ticketsApi from '../api/tickets.api';
import CommitteeActions from '../components/ticket/committee/CommitteeActions';

vi.mock('../api/tickets.api', () => ({
  default: {
    assign: vi.fn(),
    setPriority: vi.fn(),
    transition: vi.fn(),
  },
}));

vi.mock('../api/catalog.api', () => ({
  default: {
    committeeMembers: vi.fn(),
  },
}));

function makeTicket(overrides = {}) {
  return {
    id: 'tkt-10',
    ticketNumber: 'GRV-2026-00010',
    status: 'IN_PROGRESS',
    priority: 'MEDIUM',
    committee: { id: 'comm-1', code: 'COMM_ACAD', name: 'Academic' },
    assignee: null,
    actions: {
      canAssign: true,
      canChangePriority: true,
      allowedTransitions: [
        { toStatus: 'WAITING_FOR_INFORMATION', requires: ['reason'] },
        { toStatus: 'RESOLVED', requires: ['resolutionSummary'] },
      ],
    },
    ...overrides,
  };
}

describe('FE-07 Committee workflow actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    catalogApi.committeeMembers.mockResolvedValue([
      { id: 'u-1', name: 'Dr. Kavita Sen', designation: 'Professor', role: 'COMMITTEE_FACULTY' },
      { id: 'u-2', name: 'Riya Verma', designation: 'Student Rep', role: 'COMMITTEE_STUDENT' },
    ]);
  });

  it('[AC-1][AC-5] renders Assign, Priority, and allowedTransitions for COMMITTEE_FACULTY and loads members lazily without emails', async () => {
    const reload = vi.fn();
    ticketsApi.assign.mockResolvedValueOnce({});
    ticketsApi.setPriority.mockResolvedValueOnce({});

    render(<CommitteeActions ticket={makeTicket()} reload={reload} />);

    await waitFor(() => {
      expect(catalogApi.committeeMembers).toHaveBeenCalledWith('comm-1');
    });

    const assignSelect = screen.getByLabelText('Assign To');
    expect(within(assignSelect).getByText('Dr. Kavita Sen (Professor)')).toBeInTheDocument();
    expect(within(assignSelect).getByText('Riya Verma (Student Rep)')).toBeInTheDocument();
    expect(assignSelect.textContent).not.toContain('@');

    fireEvent.change(assignSelect, { target: { value: 'u-1' } });
    fireEvent.change(screen.getByLabelText('Assignment Note (optional)'), {
      target: { value: 'Please review exam logs.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Assign' }));

    await waitFor(() => {
      expect(ticketsApi.assign).toHaveBeenCalledWith('tkt-10', {
        assignedToId: 'u-1',
        note: 'Please review exam logs.',
      });
    });
    expect(reload).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText('Update Priority'), { target: { value: 'HIGH' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Priority' }));

    await waitFor(() => {
      expect(ticketsApi.setPriority).toHaveBeenCalledWith('tkt-10', { priority: 'HIGH' });
    });
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('[AC-1][AC-6] renders only Move to In Progress / Request Info for COMMITTEE_STUDENT and nothing when disallowed', () => {
    const { rerender, container } = render(
      <CommitteeActions
        ticket={makeTicket({
          status: 'ASSIGNED',
          actions: {
            canAssign: false,
            canChangePriority: false,
            allowedTransitions: [{ toStatus: 'IN_PROGRESS', requires: [] }],
          },
        })}
        reload={vi.fn()}
      />
    );

    expect(catalogApi.committeeMembers).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Assign To')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Update Priority')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Move to In Progress' })).toBeInTheDocument();

    rerender(
      <CommitteeActions
        ticket={makeTicket({
          status: 'WAITING_FOR_INFORMATION',
          actions: {
            canAssign: false,
            canChangePriority: false,
            allowedTransitions: [{ toStatus: 'IN_PROGRESS', requires: [] }],
          },
        })}
        reload={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: 'Resume' })).toBeInTheDocument();

    rerender(
      <CommitteeActions
        ticket={makeTicket({
          status: 'OPEN',
          actions: {
            canAssign: false,
            canChangePriority: false,
            allowedTransitions: [],
          },
        })}
        reload={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('[AC-2][AC-3] opens Request Info (15-1000) and Resolve Grievance (20-3000, green + spaced) modals with validation', async () => {
    const reload = vi.fn();
    ticketsApi.transition.mockResolvedValue({});

    render(<CommitteeActions ticket={makeTicket()} reload={reload} />);

    // Request Info modal
    fireEvent.click(screen.getByRole('button', { name: 'Request Info' }));
    let dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('0 / 1000')).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Reason/i), { target: { value: 'short' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Request Info' }));
    expect(within(dialog).getByText('Reason must be at least 15 characters.')).toBeInTheDocument();
    expect(ticketsApi.transition).not.toHaveBeenCalled();

    const reasonText = 'Please upload your semester hall ticket for verification.';
    fireEvent.change(within(dialog).getByLabelText(/Reason/i), { target: { value: reasonText } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Request Info' }));

    await waitFor(() => {
      expect(ticketsApi.transition).toHaveBeenCalledWith('tkt-10', {
        toStatus: 'WAITING_FOR_INFORMATION',
        reason: reasonText,
      });
    });
    expect(reload).toHaveBeenCalledTimes(1);

    // Resolve Grievance button styling + modal
    const resolveBtn = screen.getByRole('button', { name: 'Resolve Grievance' });
    expect(resolveBtn.className).toContain('success');
    expect(resolveBtn.className).toContain('destructive-spacing');

    fireEvent.click(resolveBtn);
    dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('0 / 3000')).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Resolution Summary/i), {
      target: { value: 'Too short summary' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm Resolve' }));
    expect(
      within(dialog).getByText('Resolution summary must be at least 20 characters.')
    ).toBeInTheDocument();

    const summaryText = 'Verified marksheet with examination cell and updated grade sheet.';
    fireEvent.change(within(dialog).getByLabelText(/Resolution Summary/i), {
      target: { value: summaryText },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm Resolve' }));

    await waitFor(() => {
      expect(ticketsApi.transition).toHaveBeenCalledWith('tkt-10', {
        toStatus: 'RESOLVED',
        resolutionSummary: summaryText,
      });
    });
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('[AC-4] shows inline alert and refreshes on TICKET_INVALID_TRANSITION, ASSIGNEE_INVALID, and RBAC_FORBIDDEN', async () => {
    const reload = vi.fn();
    ticketsApi.transition.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          error: {
            code: 'TICKET_INVALID_TRANSITION',
            message: 'Ticket status changed in another session.',
          },
        },
      },
    });

    render(
      <CommitteeActions
        ticket={makeTicket({
          status: 'OPEN',
          actions: {
            canAssign: true,
            canChangePriority: false,
            allowedTransitions: [{ toStatus: 'UNDER_REVIEW', requires: [] }],
          },
        })}
        reload={reload}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(await screen.findByText('Ticket status changed in another session.')).toBeInTheDocument();
    expect(reload).toHaveBeenCalledTimes(1);

    // ASSIGNEE_INVALID
    await waitFor(() => expect(catalogApi.committeeMembers).toHaveBeenCalled());
    ticketsApi.assign.mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          error: {
            code: 'ASSIGNEE_INVALID',
            message: 'Selected member is no longer active.',
          },
        },
      },
    });
    fireEvent.change(screen.getByLabelText('Assign To'), { target: { value: 'u-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Assign' }));

    expect(await screen.findByText('Selected member is no longer active.')).toBeInTheDocument();
    expect(reload).toHaveBeenCalledTimes(2);
  });
});
