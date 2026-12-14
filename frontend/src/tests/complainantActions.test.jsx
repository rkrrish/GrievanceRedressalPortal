import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ticketsApi from '../api/tickets.api';
import ComplainantActions from '../components/ticket/complainant/ComplainantActions';

vi.mock('../api/tickets.api', () => ({
  default: {
    transition: vi.fn(),
    feedback: vi.fn(),
  },
}));

function makeTicket(overrides = {}) {
  return {
    id: 'tkt-1',
    ticketNumber: 'GRV-2026-00014',
    status: 'RESOLVED',
    resolvedAt: '2026-01-01T10:00:00.000Z',
    feedback: null,
    actions: {
      allowedTransitions: [
        { toStatus: 'CLOSED', requires: [] },
        { toStatus: 'REOPENED', requires: ['reason'] },
      ],
      canSubmitFeedback: true,
    },
    ...overrides,
  };
}

describe('FE-06 Complainant resolution actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('[AC-1] renders Confirm & Close and Reopen Grievance purely from actions.allowedTransitions with destructive-spacing', () => {
    const ticket = makeTicket({
      // Even with an old resolvedAt (>7 days), UI follows server actions rather than hard-coded 7-day logic
      resolvedAt: '2020-01-01T00:00:00.000Z',
    });
    render(<ComplainantActions ticket={ticket} reload={vi.fn()} />);

    const closeBtn = screen.getByRole('button', { name: 'Confirm & Close' });
    const reopenBtn = screen.getByRole('button', { name: 'Reopen Grievance' });

    expect(closeBtn).toBeInTheDocument();
    expect(reopenBtn).toBeInTheDocument();
    expect(reopenBtn.className).toContain('destructive-spacing');
  });

  it('[AC-2] opens Reopen modal with 15-1000 char counter, validates length, and handles 409 TICKET_REOPEN_POLICY_VIOLATION', async () => {
    const reload = vi.fn();
    ticketsApi.transition.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          error: {
            code: 'TICKET_REOPEN_POLICY_VIOLATION',
            message: 'Reopen window has expired.',
          },
        },
      },
    });

    render(<ComplainantActions ticket={makeTicket()} reload={reload} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reopen Grievance' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('0 / 1000')).toBeInTheDocument();

    const textarea = within(dialog).getByLabelText(/Reason for reopening/i);
    fireEvent.change(textarea, { target: { value: 'Too short' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm Reopen' }));
    expect(within(dialog).getByText('Reason must be at least 15 characters.')).toBeInTheDocument();
    expect(ticketsApi.transition).not.toHaveBeenCalled();

    const validReason = 'The issue has recurred after the previous fix was applied.';
    fireEvent.change(textarea, { target: { value: validReason } });
    expect(within(dialog).getByText(`${validReason.length} / 1000`)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm Reopen' }));

    await waitFor(() => {
      expect(ticketsApi.transition).toHaveBeenCalledWith('tkt-1', {
        toStatus: 'REOPENED',
        reason: validReason,
      });
    });
    expect(await within(dialog).findByText('Reopen window has expired.')).toBeInTheDocument();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('[AC-3] Confirm & Close opens confirm modal and calls transition + reload on confirm', async () => {
    const reload = vi.fn();
    ticketsApi.transition.mockResolvedValueOnce({ status: 'CLOSED' });

    render(<ComplainantActions ticket={makeTicket()} reload={reload} />);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm & Close' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Confirm & Close Grievance/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm & Close' }));

    await waitFor(() => {
      expect(ticketsApi.transition).toHaveBeenCalledWith('tkt-1', { toStatus: 'CLOSED' });
    });
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('[AC-4] renders keyboard-accessible 1-5 star feedback form, shows read-only rating after submit, and handles 409 FEEDBACK_ALREADY_SUBMITTED', async () => {
    const reload = vi.fn();
    ticketsApi.feedback.mockResolvedValueOnce({
      feedback: {
        rating: 4,
        comment: 'Resolved promptly.',
        submittedAt: '2026-12-14T10:00:00.000Z',
      },
    });

    const { rerender } = render(<ComplainantActions ticket={makeTicket()} reload={reload} />);

    const star1 = screen.getByRole('radio', { name: '1 star' });
    fireEvent.click(star1);
    fireEvent.keyDown(star1, { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('radio', { name: '2 stars' }), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('radio', { name: '3 stars' }), { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: '4 stars' })).toHaveAttribute('aria-checked', 'true');

    fireEvent.change(screen.getByLabelText(/Comment \(optional\)/i), {
      target: { value: 'Resolved promptly.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Feedback' }));

    await waitFor(() => {
      expect(ticketsApi.feedback).toHaveBeenCalledWith('tkt-1', {
        rating: 4,
        comment: 'Resolved promptly.',
      });
    });
    expect(await screen.findByText('Your Rating: 4 / 5')).toBeInTheDocument();
    expect(screen.getByText('Resolved promptly.')).toBeInTheDocument();
    expect(reload).toHaveBeenCalledTimes(1);

    // 409 FEEDBACK_ALREADY_SUBMITTED on a fresh instance
    ticketsApi.feedback.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          error: {
            code: 'FEEDBACK_ALREADY_SUBMITTED',
            message: 'Feedback already submitted for this grievance.',
          },
        },
      },
    });

    rerender(<ComplainantActions ticket={makeTicket({ id: 'tkt-2' })} reload={reload} />);
    fireEvent.click(screen.getByRole('radio', { name: '5 stars' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit Feedback' }));

    expect(
      await screen.findByText('Feedback already submitted for this grievance.')
    ).toBeInTheDocument();
  });

  it('[AC-5] disables buttons while pending and prevents double submit', async () => {
    let resolveFn;
    ticketsApi.transition.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFn = resolve;
        })
    );

    render(<ComplainantActions ticket={makeTicket()} reload={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm & Close' }));

    const dialog = screen.getByRole('dialog');
    const confirmBtn = within(dialog).getByRole('button', { name: 'Confirm & Close' });
    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    expect(ticketsApi.transition).toHaveBeenCalledTimes(1);
    expect(within(dialog).getByRole('button', { name: 'Closing…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();

    resolveFn({ status: 'CLOSED' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('[AC-6] renders correct controls for RESOLVED, CLOSED, REOPENED, and IN_PROGRESS action fixtures', () => {
    const { rerender, container } = render(
      <ComplainantActions
        ticket={makeTicket({
          status: 'RESOLVED',
          actions: {
            allowedTransitions: [
              { toStatus: 'CLOSED', requires: [] },
              { toStatus: 'REOPENED', requires: ['reason'] },
            ],
            canSubmitFeedback: true,
          },
        })}
        reload={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: 'Confirm & Close' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reopen Grievance' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit Feedback' })).toBeInTheDocument();

    rerender(
      <ComplainantActions
        ticket={makeTicket({
          status: 'CLOSED',
          feedback: { rating: 5, comment: 'Great', submittedAt: '2026-12-14T10:00:00.000Z' },
          actions: { allowedTransitions: [], canSubmitFeedback: false },
        })}
        reload={vi.fn()}
      />
    );
    expect(screen.queryByRole('button', { name: 'Confirm & Close' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reopen Grievance' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit Feedback' })).not.toBeInTheDocument();
    expect(screen.getByText('Your Rating: 5 / 5')).toBeInTheDocument();

    rerender(
      <ComplainantActions
        ticket={makeTicket({
          status: 'REOPENED',
          actions: { allowedTransitions: [], canSubmitFeedback: false },
        })}
        reload={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <ComplainantActions
        ticket={makeTicket({
          status: 'IN_PROGRESS',
          actions: { allowedTransitions: [], canSubmitFeedback: false },
        })}
        reload={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});
