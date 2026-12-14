import { useState } from 'react';
import { getApiError } from '../../api/axiosClient';
import ticketsApi from '../../api/tickets.api';
import downloadBlob from '../../utils/downloadBlob';
import { formatDate } from '../../utils/formatDate';
import Button from '../ui/Button';
import InlineAlert from '../ui/InlineAlert';
import styles from './ticket.module.css';

const MIME_LABELS = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
};

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function uploaderLabel(actor) {
  if (!actor?.name) return 'Unknown';
  return actor.designation ? `${actor.name} (${actor.designation})` : actor.name;
}

/**
 * Attachment list with authenticated blob download (FE-08).
 *
 * @param {{attachments?: object[]}} props
 */
export default function AttachmentList({ attachments = [] }) {
  const [downloadingId, setDownloadingId] = useState(null);
  const [downloadError, setDownloadError] = useState(null);

  async function handleDownload(attachment) {
    if (downloadingId) return;
    setDownloadingId(attachment.id);
    setDownloadError(null);

    try {
      const { blob, filename } = await ticketsApi.downloadAttachment(attachment.id);
      downloadBlob(blob, filename || attachment.originalName || 'attachment');
    } catch (err) {
      const status = err?.response?.status;
      const parsed = getApiError(err);
      if (parsed.code !== 'NETWORK_ERROR') {
        setDownloadError(parsed.message);
      } else if (status === 403) {
        setDownloadError('You do not have permission to download this attachment.');
      } else if (status === 404) {
        setDownloadError('Attachment not found.');
      } else {
        setDownloadError(parsed.message);
      }
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <section className={styles.attachmentsBlock} aria-label="Attachments">
      <h3 className={styles.sectionTitle}>Attachments</h3>
      {downloadError ? <InlineAlert variant="error">{downloadError}</InlineAlert> : null}

      {attachments.length === 0 ? (
        <p className={styles.emptyText}>No attachments yet.</p>
      ) : (
        <ul className={styles.attachmentList}>
          {attachments.map((att) => (
            <li key={att.id} className={styles.attachmentItem}>
              <div className={styles.attachmentInfo}>
                <span className={styles.attachmentName}>
                  {att.originalName}
                  {att.isInternal ? (
                    <span className={styles.internalLabel}>Internal (committee only)</span>
                  ) : null}
                </span>
                <span className={styles.metaLine}>
                  {MIME_LABELS[att.mimeType] ?? att.mimeType} · {formatBytes(att.sizeBytes)} ·{' '}
                  {uploaderLabel(att.uploadedBy)} · {formatDate(att.createdAt)}
                </span>
              </div>
              <Button
                variant="secondary"
                disabled={downloadingId === att.id}
                onClick={() => handleDownload(att)}
              >
                {downloadingId === att.id ? 'Downloading…' : 'Download'}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
