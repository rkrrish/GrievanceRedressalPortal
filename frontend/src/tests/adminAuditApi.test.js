import { beforeEach, describe, expect, it, vi } from 'vitest';
import axiosClient from '../api/axiosClient';
import adminApi from '../api/admin.api';

vi.mock('../api/axiosClient', () => ({
  default: { get: vi.fn() },
  unwrapData: (response) => response?.data?.data,
  unwrapList: (response) => ({
    items: response?.data?.data ?? [],
    meta: response?.data?.meta ?? null,
  }),
}));

describe('Admin audit API wrappers (FE-11)', () => {
  beforeEach(() => {
    axiosClient.get.mockReset();
  });

  it('[AC-1] lists audit logs through the paginated envelope', async () => {
    axiosClient.get.mockResolvedValue({
      data: {
        success: true,
        data: [{ id: 'log-1', action: 'TICKET_CREATED' }],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    });

    const result = await adminApi.auditLogs({ page: 1, limit: 10, action: 'TICKET_CREATED' });

    expect(axiosClient.get).toHaveBeenCalledWith('/admin/audit-logs', {
      params: { page: 1, limit: 10, action: 'TICKET_CREATED' },
    });
    expect(result.items).toHaveLength(1);
    expect(result.meta.total).toBe(1);
  });

  it('[AC-3] parses the server filename and the truncation header from the blob export', async () => {
    const blob = new Blob(['timestamp,action'], { type: 'text/csv' });
    axiosClient.get.mockResolvedValue({
      data: blob,
      headers: {
        'content-disposition': 'attachment; filename="audit-logs-20261214-1030.csv"',
        'x-export-truncated': 'true',
      },
    });

    const result = await adminApi.exportAuditLogs({ format: 'csv', action: 'TICKET_CREATED' });

    expect(axiosClient.get).toHaveBeenCalledWith('/admin/audit-logs/export', {
      params: { format: 'csv', action: 'TICKET_CREATED' },
      responseType: 'blob',
    });
    expect(result).toEqual({
      blob,
      filename: 'audit-logs-20261214-1030.csv',
      truncated: true,
    });
  });

  it('[AC-3] falls back to a generic filename when the export headers are absent', async () => {
    const blob = new Blob(['{}'], { type: 'application/json' });
    axiosClient.get.mockResolvedValue({ data: blob, headers: {} });

    const result = await adminApi.exportAuditLogs({ format: 'json' });

    expect(result.filename).toBe('audit-logs-export.json');
    expect(result.truncated).toBe(false);
  });

  it('[AC-4] unwraps the AdminStats payload', async () => {
    axiosClient.get.mockResolvedValue({
      data: { success: true, data: { tickets: { total: 3 }, users: { active: 2 } } },
    });

    await expect(adminApi.stats()).resolves.toEqual({
      tickets: { total: 3 },
      users: { active: 2 },
    });
    expect(axiosClient.get).toHaveBeenCalledWith('/admin/stats');
  });
});
