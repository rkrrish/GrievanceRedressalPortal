import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob } from '../utils/downloadBlob';

const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

afterEach(() => {
  if (originalCreateObjectURL) URL.createObjectURL = originalCreateObjectURL;
  else delete URL.createObjectURL;
  if (originalRevokeObjectURL) URL.revokeObjectURL = originalRevokeObjectURL;
  else delete URL.revokeObjectURL;
});

describe('downloadBlob (FE-11)', () => {
  it('[AC-3] clicks a named download anchor for the blob and revokes the object URL', () => {
    const blob = new Blob(['timestamp,action'], { type: 'text/csv' });
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadBlob(blob, 'audit-logs-20261214-1030.csv');

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    const anchor = clickSpy.mock.instances[0];
    expect(anchor.download).toBe('audit-logs-20261214-1030.csv');
    expect(anchor.href).toBe('blob:mock-url');
    expect(document.body.contains(anchor)).toBe(false);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });

  it('[AC-3] is a no-op when there is no blob', () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadBlob(null, 'audit-logs.csv');

    expect(clickSpy).not.toHaveBeenCalled();
  });
});
