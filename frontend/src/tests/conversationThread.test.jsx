import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ticketsApi from '../api/tickets.api';
import ConversationThread from '../components/ticket/ConversationThread';
import calloutStyles from '../components/ui/CalloutBox.module.css';
import { ROLES } from '../constants/roles';
import { formatDate } from '../utils/formatDate';

vi.mock('../api/tickets.api');

function makeTicket(overrides = {}) {
  return {
    id: 't-1',
    ticketNumber: 'GRV-2026-00014',
    subject: 'Exam paper recheck',
    status: 'IN_PROGRESS',
    actions: {
      allowedTransitions: [],
      canAssign: false,
      canChangePriority: false,
      canPostPublicReply: true,
      canPostInternalNote: false,
      canUploadAttachment: true,
      canSubmitFeedback: false,
    },
    ...overrides,
  };
}

function apiError(status, code, message, details = []) {
  return {
    response: {
      status,
      data: { success: false, error: { code, message, details } },
    },
  };
}

const SAMPLE_MESSAGES = [
  {
    id: 'm-2',
    ticketId: 't-1',
    sender: {
      id: 'u-cf',
      name: 'Prof. Rao',
      designation: 'Professor',
      role: ROLES.COMMITTEE_FACULTY,
    },
    isComplainant: false,
    body: 'Verified with exam cell; valid case.',
    isInternal: true,
    createdAt: '2026-12-02T05:00:00.000Z',
  },
  {
    id: 'm-1',
    ticketId: 't-1',
    sender: {
      id: 'u-s1',
      name: 'Aarav S.',
      designation: 'B.Tech Student',
      role: ROLES.STUDENT,
    },
    isComplainant: true,
    body: 'Please check my semester hall ticket.',
    isInternal: false,
    createdAt: '2026-12-01T05:00:00.000Z',
  },
];

beforeEach(() => {
  vi.resetAllMocks();
});

describe('ConversationThread (FE-05)', () => {
  it('[AC-1] renders messages ascending with sender info, IST time, internal CalloutBox and complainant marker', async () => {
    ticketsApi.messages.mockResolvedValue({
      items: SAMPLE_MESSAGES,
      meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
    });

    render(<ConversationThread ticket={makeTicket()} />);

    const list = await screen.findByRole('list', { name: 'Conversation messages' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);

    // Ascending order: m-1 (Dec 01) before m-2 (Dec 02)
    expect(items[0]).toHaveTextContent('Aarav S.');
    expect(items[0]).toHaveTextContent('B.Tech Student');
    expect(items[0]).toHaveTextContent('Student');
    expect(items[0]).toHaveTextContent('Complainant');
    expect(items[0]).toHaveTextContent(formatDate('2026-12-01T05:00:00.000Z'));
    expect(items[0]).toHaveTextContent('Please check my semester hall ticket.');

    // Internal note rendered inside CalloutBox with required label
    const callout = items[1].querySelector(`.${calloutStyles.callout}`);
    expect(callout).not.toBeNull();
    expect(callout).toHaveTextContent('Internal Note — Committee Only');
    expect(callout).toHaveTextContent('Prof. Rao');
    expect(callout).toHaveTextContent('Professor');
    expect(callout).toHaveTextContent('Faculty Committee');
    expect(callout).toHaveTextContent(formatDate('2026-12-02T05:00:00.000Z'));
    expect(callout).toHaveTextContent('Verified with exam cell; valid case.');
  });

  it('[AC-2] hides Public/Internal radio for complainant and shows counter + Post Message button', async () => {
    ticketsApi.messages.mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });

    render(
      <ConversationThread
        ticket={makeTicket({
          actions: { canPostPublicReply: true, canPostInternalNote: false },
        })}
      />
    );

    expect(await screen.findByText('No messages yet.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Add Message/)).toBeInTheDocument();
    expect(screen.getByText('0 / 4000 characters')).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Public Reply' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Internal Note' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Post Message' })).toBeInTheDocument();

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Add Message/), 'Hello');
    expect(screen.getByText('5 / 4000 characters')).toBeInTheDocument();
  });

  it('[AC-2] shows Public Reply / Internal Note radio for committee faculty and defaults to Internal Note when public is disallowed', async () => {
    ticketsApi.messages.mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });

    const { rerender } = render(
      <ConversationThread
        ticket={makeTicket({
          actions: { canPostPublicReply: true, canPostInternalNote: true },
        })}
      />
    );

    const publicRadio = await screen.findByRole('radio', { name: 'Public Reply' });
    const internalRadio = screen.getByRole('radio', { name: 'Internal Note' });
    expect(publicRadio).toBeChecked();
    expect(publicRadio).toBeEnabled();
    expect(internalRadio).not.toBeChecked();

    // Unassigned COMMITTEE_STUDENT: canPostPublicReply false, canPostInternalNote true
    rerender(
      <ConversationThread
        ticket={makeTicket({
          actions: { canPostPublicReply: false, canPostInternalNote: true },
        })}
      />
    );

    expect(screen.getByRole('radio', { name: 'Public Reply' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Internal Note' })).toBeChecked();

    // Neither allowed: composer hidden entirely
    rerender(
      <ConversationThread
        ticket={makeTicket({
          actions: { canPostPublicReply: false, canPostInternalNote: false },
        })}
      />
    );

    expect(screen.queryByLabelText(/Add Message/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Post Message' })).not.toBeInTheDocument();
  });

  it('[AC-3] refreshes messages on post and calls reload() when ticketStatus changes (auto-resume)', async () => {
    const reload = vi.fn();
    ticketsApi.messages
      .mockResolvedValueOnce({
        items: [],
        meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        items: [SAMPLE_MESSAGES[1]],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });

    ticketsApi.postMessage.mockResolvedValue({
      message: SAMPLE_MESSAGES[1],
      ticketStatus: 'IN_PROGRESS',
    });

    render(
      <ConversationThread
        ticket={makeTicket({ status: 'WAITING_FOR_INFORMATION' })}
        reload={reload}
      />
    );

    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/Add Message/), 'Uploaded the hall ticket.');
    await user.click(screen.getByRole('button', { name: 'Post Message' }));

    await waitFor(() => {
      expect(ticketsApi.postMessage).toHaveBeenCalledWith('t-1', {
        body: 'Uploaded the hall ticket.',
        isInternal: false,
      });
    });

    expect(await screen.findByText('Please check my semester hall ticket.')).toBeInTheDocument();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('[AC-3] posts internal note when selected and skips reload() when status is unchanged', async () => {
    const reload = vi.fn();
    ticketsApi.messages.mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });
    ticketsApi.postMessage.mockResolvedValue({
      message: SAMPLE_MESSAGES[0],
      ticketStatus: 'IN_PROGRESS',
    });

    render(
      <ConversationThread
        ticket={makeTicket({
          status: 'IN_PROGRESS',
          actions: { canPostPublicReply: true, canPostInternalNote: true },
        })}
        reload={reload}
      />
    );

    const user = userEvent.setup();
    await user.click(await screen.findByRole('radio', { name: 'Internal Note' }));
    await user.type(screen.getByLabelText(/Add Message/), 'Committee note.');
    await user.click(screen.getByRole('button', { name: 'Post Message' }));

    await waitFor(() => {
      expect(ticketsApi.postMessage).toHaveBeenCalledWith('t-1', {
        body: 'Committee note.',
        isInternal: true,
      });
    });

    expect(reload).not.toHaveBeenCalled();
  });

  it('[AC-4] replaces composer with read-only notice on 409 TICKET_CLOSED and shows inline field errors', async () => {
    ticketsApi.messages.mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });

    render(<ConversationThread ticket={makeTicket()} />);
    const user = userEvent.setup();

    // Client-side empty validation
    await user.click(await screen.findByRole('button', { name: 'Post Message' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Message body is required.');
    expect(ticketsApi.postMessage).not.toHaveBeenCalled();

    // Server-side 400 field error
    ticketsApi.postMessage.mockRejectedValueOnce(
      apiError(400, 'VALIDATION_ERROR', 'Validation failed', [
        { field: 'body', message: 'Message body must be at most 4000 characters.' },
      ])
    );
    await user.type(screen.getByLabelText(/Add Message/), 'Test reply');
    await user.click(screen.getByRole('button', { name: 'Post Message' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Message body must be at most 4000 characters.'
    );

    // 409 TICKET_CLOSED replaces composer with read-only notice
    ticketsApi.postMessage.mockRejectedValueOnce(
      apiError(409, 'TICKET_CLOSED', 'Cannot post on a closed ticket.')
    );
    await user.click(screen.getByRole('button', { name: 'Post Message' }));
    expect(
      await screen.findByText('This grievance is closed. New messages cannot be posted.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Post Message' })).not.toBeInTheDocument();
  });

  it('[AC-5] supports Load earlier pagination when totalPages > 1', async () => {
    const olderMessage = {
      id: 'm-0',
      ticketId: 't-1',
      sender: { name: 'Aarav S.', designation: 'Student', role: ROLES.STUDENT },
      isComplainant: true,
      body: 'Initial question.',
      isInternal: false,
      createdAt: '2026-11-30T05:00:00.000Z',
    };

    ticketsApi.messages
      .mockResolvedValueOnce({
        items: [olderMessage],
        meta: { page: 1, limit: 20, total: 21, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        items: [SAMPLE_MESSAGES[1]],
        meta: { page: 2, limit: 20, total: 21, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        items: [olderMessage],
        meta: { page: 1, limit: 20, total: 21, totalPages: 2 },
      });

    render(<ConversationThread ticket={makeTicket()} />);

    expect(await screen.findByText('Please check my semester hall ticket.')).toBeInTheDocument();
    expect(screen.queryByText('Initial question.')).not.toBeInTheDocument();

    const loadEarlierBtn = screen.getByRole('button', { name: 'Load earlier' });
    const user = userEvent.setup();
    await user.click(loadEarlierBtn);

    expect(await screen.findByText('Initial question.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load earlier' })).not.toBeInTheDocument();
  });

  it('[AC-6] COMMITTEE_STUDENT view never renders user ids or emails', async () => {
    ticketsApi.messages.mockResolvedValue({
      items: [
        {
          id: 'm-masked',
          ticketId: 't-1',
          sender: {
            name: 'Aarav S.',
            designation: 'Student',
            role: ROLES.STUDENT,
          },
          isComplainant: true,
          body: 'Masked message body.',
          isInternal: false,
          createdAt: '2026-12-01T05:00:00.000Z',
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    const { container } = render(<ConversationThread ticket={makeTicket()} />);
    expect(await screen.findByText('Masked message body.')).toBeInTheDocument();
    expect(container.textContent).toContain('Aarav S.');
    expect(container.textContent).toContain('Student');
    expect(container.textContent).not.toContain('@');
  });

  it('[AC-7] shows error alert and retry button when loading messages fails', async () => {
    ticketsApi.messages
      .mockRejectedValueOnce(apiError(500, 'INTERNAL_SERVER_ERROR', 'Server error'))
      .mockResolvedValueOnce({
        items: [SAMPLE_MESSAGES[1]],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });

    render(<ConversationThread ticket={makeTicket()} />);

    expect(await screen.findByText('Could not load messages')).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Please check my semester hall ticket.')).toBeInTheDocument();
  });
});
