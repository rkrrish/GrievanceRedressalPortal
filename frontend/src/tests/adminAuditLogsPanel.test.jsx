import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AuditLogsPanel from '../pages/admin/panels/AuditLogsPanel';
import adminApi from '../api/admin.api';
import { AUDIT_ACTION_VALUES } from '../constants/auditActions';
import { downloadBlob } from '../utils/downloadBlob';
import { formatDate } from '../utils/formatDate';

vi.mock('../api/admin.api');
vi.mock('../utils/downloadBlob');

const LOGIN_LOG = {
  id: 'log-1',
  actor: { id: 'u-admin', name: 'Adi Admin', role: 'ADMIN' },
  actorRole: 'ADMIN',
  action: 'AUTH_LOGIN_SUCCESS',
  targetType: 'AUTH',
  targetId: null,
  beforeState: null,
  afterState: null,
  metadata: { email: 'admin@cw0.edu' },
  ipAddress: '127.0.0.1',
  createdAt: '2026-12-14T05:00:00.000Z',
};

const AUTO_CLOSE_LOG = {
  id: 'log-2',
  actor: null,
  actorRole: 'SYSTEM',
  action: 'TICKET_AUTO_CLOSED',
  targetType: 'TICKET',
  targetId: '64f000000000000000000001',
  beforeState: { status: 'RESOLVED' },
  afterState: { status: 'CLOSED' },
  metadata: { reason: 'window elapsed' },
  ipAddress: null,
  createdAt: '2026-12-14T04:30:00.000Z',
};

function apiError(code, message = 'The request failed.') {
  return { response: { status: 400, data: { success: false, error: { code, message } } } };
}

beforeEach(() => {
  adminApi.auditLogs.mockResolvedValue({
    items: [LOGIN_LOG, AUTO_CLOSE_LOG],
    meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
  });
});

describe('Admin audit logs panel (FE-11)', () => {
  it('[AC-1][AC-5] renders the filter bar, six read-only columns and IST timestamps', async () => {
    render(<AuditLogsPanel />);

    const table = await screen.findByRole('table');
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent);
    expect(headers).toEqual(['Timestamp', 'Actor', 'Role', 'Action', 'Target', 'Details']);
    expect(headers.length).toBeLessThanOrEqual(6);

    // D-23: timestamps are rendered in IST.
    expect(within(table).getByText(formatDate(LOGIN_LOG.createdAt))).toBeInTheDocument();

    // The action dropdown mirrors the D.5 catalogue.
    const actionSelect = screen.getByLabelText('Action Type');
    expect(within(actionSelect).getAllByRole('option')).toHaveLength(
      AUDIT_ACTION_VALUES.length + 1
    );
    expect(screen.getByLabelText('Start Date')).toHaveAttribute('type', 'date');
    expect(screen.getByLabelText('End Date')).toHaveAttribute('type', 'date');

    expect(adminApi.auditLogs).toHaveBeenCalledWith({ page: 1, limit: 10 });
  });

  it('[AC-1] expands before/after/metadata JSON in a CalloutBox from Details', async () => {
    const user = userEvent.setup();
    render(<AuditLogsPanel />);

    const table = await screen.findByRole('table');
    const row = within(table).getByText('TICKET_AUTO_CLOSED').closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Details' }));

    const callout = screen.getByText('Details — TICKET_AUTO_CLOSED').closest('aside');
    expect(callout).toHaveTextContent('Before');
    expect(callout).toHaveTextContent('"status": "RESOLVED"');
    expect(callout).toHaveTextContent('After');
    expect(callout).toHaveTextContent('"status": "CLOSED"');
    expect(callout).toHaveTextContent('Metadata');
    expect(callout).toHaveTextContent('"reason": "window elapsed"');

    await user.click(within(row).getByRole('button', { name: 'Hide' }));
    expect(screen.queryByText('Details — TICKET_AUTO_CLOSED')).not.toBeInTheDocument();
  });

  it('[AC-1] paginates through the audit log pages', async () => {
    adminApi.auditLogs.mockResolvedValue({
      items: [LOGIN_LOG],
      meta: { page: 1, limit: 10, total: 20, totalPages: 2 },
    });

    const user = userEvent.setup();
    render(<AuditLogsPanel />);
    await screen.findByRole('table');

    await user.click(screen.getByRole('button', { name: /next/i }));

    await waitFor(() =>
      expect(adminApi.auditLogs).toHaveBeenLastCalledWith({ page: 2, limit: 10 })
    );
  });

  it('[AC-2] offers no edit, delete or create controls anywhere', async () => {
    render(<AuditLogsPanel />);
    await screen.findByRole('table');

    expect(
      screen.queryByRole('button', { name: /edit|delete|remove|create|save|update/i })
    ).not.toBeInTheDocument();
    // The only actions are the read-only helpers.
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Details' })).toHaveLength(2);
  });

  it('[AC-3] exports CSV with the active filters, the server filename and a truncation notice', async () => {
    const blob = new Blob(['timestamp,action'], { type: 'text/csv' });
    adminApi.exportAuditLogs.mockResolvedValue({
      blob,
      filename: 'audit-logs-20261214-1030.csv',
      truncated: true,
    });

    const user = userEvent.setup();
    render(<AuditLogsPanel />);
    await screen.findByRole('table');

    await user.selectOptions(screen.getByLabelText('Action Type'), 'TICKET_CREATED');
    fireEvent.change(screen.getByLabelText('Start Date'), { target: { value: '2026-12-01' } });

    await user.click(screen.getByRole('button', { name: 'Export CSV' }));

    await waitFor(() =>
      expect(adminApi.exportAuditLogs).toHaveBeenCalledWith({
        action: 'TICKET_CREATED',
        from: new Date('2026-12-01T00:00:00+05:30').toISOString(),
        format: 'csv',
      })
    );
    expect(downloadBlob).toHaveBeenCalledWith(blob, 'audit-logs-20261214-1030.csv');
    expect(await screen.findByText(/truncated to the first 10,000 rows/i)).toBeInTheDocument();
  });

  it('[AC-6] forwards the action and date filters to the list request', async () => {
    const user = userEvent.setup();
    render(<AuditLogsPanel />);
    await screen.findByRole('table');

    await user.selectOptions(screen.getByLabelText('Action Type'), 'TICKET_CREATED');
    fireEvent.change(screen.getByLabelText('Start Date'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('End Date'), { target: { value: '2026-12-05' } });

    await waitFor(() =>
      expect(adminApi.auditLogs).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        action: 'TICKET_CREATED',
        from: new Date('2026-12-01T00:00:00+05:30').toISOString(),
        to: new Date('2026-12-05T23:59:59.999+05:30').toISOString(),
      })
    );
  });

  it('[AC-5] shows the empty state when no audit records exist', async () => {
    adminApi.auditLogs.mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });

    render(<AuditLogsPanel />);

    expect(await screen.findByText('No audit records yet.')).toBeInTheDocument();
  });

  it('[AC-5] shows the loading spinner, then an error with a working retry', async () => {
    adminApi.auditLogs.mockRejectedValueOnce(apiError('RATE_LIMIT_EXCEEDED', 'Too many requests.'));
    adminApi.auditLogs.mockResolvedValueOnce({
      items: [LOGIN_LOG],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    const user = userEvent.setup();
    render(<AuditLogsPanel />);

    expect(screen.getByText('Loading audit logs…')).toBeInTheDocument();
    expect(await screen.findByText('Too many requests.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    // "Adi Admin" is unique to the table row (the action code also appears in the dropdown).
    expect(await screen.findByText('Adi Admin')).toBeInTheDocument();
  });
});
