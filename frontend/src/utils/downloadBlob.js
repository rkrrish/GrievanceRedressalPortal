/**
 * Trigger a browser download for an in-memory Blob (Addendum D-21).
 *
 * The audit export is fetched with axios because the request needs the Bearer
 * token; a plain `<a href>` to the endpoint would be unauthenticated. The
 * server-provided filename is applied to the anchor's `download` attribute.
 */
export function downloadBlob(blob, filename = 'download') {
  if (!blob || typeof document === 'undefined') return;

  const supportsObjectUrl = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';
  const url = supportsObjectUrl ? URL.createObjectURL(blob) : null;

  const anchor = document.createElement('a');
  anchor.href = url ?? '';
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  if (url) URL.revokeObjectURL(url);
}

export default downloadBlob;
