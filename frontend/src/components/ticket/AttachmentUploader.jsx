import { useRef, useState } from 'react';
import { getApiError } from '../../api/axiosClient';
import ticketsApi from '../../api/tickets.api';
import { COMMITTEE_ROLES } from '../../constants/roles';
import { useAuth } from '../../context/AuthContext';
import Button from '../ui/Button';
import InlineAlert from '../ui/InlineAlert';
import FileDropField from './FileDropField';
import styles from './ticket.module.css';

/**
 * Detail-page attachment uploader (FE-08).
 * Shown iff `ticket.actions.canUploadAttachment`; committee callers see the
 * "Internal (committee only)" checkbox when internal notes/uploads are allowed.
 *
 * @param {{ticket: object, onUploaded: () => void}} props
 */
export default function AttachmentUploader({ ticket, onUploaded }) {
  const { role } = useAuth();
  const [files, setFiles] = useState([]);
  const [isInternal, setIsInternal] = useState(false);
  const [validationError, setValidationError] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const inFlightRef = useRef(false);

  if (!ticket.actions?.canUploadAttachment) return null;

  const canMarkInternal =
    COMMITTEE_ROLES.includes(role) && ticket.actions?.canPostInternalNote !== false;

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlightRef.current || files.length === 0) return;

    inFlightRef.current = true;
    setUploading(true);
    setApiError(null);
    setValidationError(null);

    try {
      await ticketsApi.uploadAttachments(ticket.id, files, {
        isInternal: canMarkInternal ? isInternal : false,
      });
      setFiles([]);
      setIsInternal(false);
      onUploaded();
    } catch (err) {
      const parsed = getApiError(err);
      setApiError(parsed.message);
      if (parsed.code === 'TICKET_CLOSED') {
        onUploaded();
      }
    } finally {
      inFlightRef.current = false;
      setUploading(false);
    }
  }

  return (
    <form className={styles.uploaderForm} onSubmit={handleSubmit} noValidate>
      {apiError ? <InlineAlert variant="error">{apiError}</InlineAlert> : null}

      <FileDropField
        id={`detail-attachments-${ticket.id}`}
        label="Add Attachments"
        files={files}
        onChange={setFiles}
        error={validationError}
        onValidationError={setValidationError}
        disabled={uploading}
      />

      {canMarkInternal ? (
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={isInternal}
            disabled={uploading}
            onChange={(e) => setIsInternal(e.target.checked)}
          />
          Internal (committee only)
        </label>
      ) : null}

      <div className={styles.composerActions}>
        <Button type="submit" variant="secondary" disabled={uploading || files.length === 0}>
          {uploading ? 'Uploading…' : 'Upload Attachments'}
        </Button>
      </div>
    </form>
  );
}
