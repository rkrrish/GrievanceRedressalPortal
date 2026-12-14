import { useState } from 'react';
import { classNames } from '../../utils/classNames';
import FormField from '../ui/FormField';
import styles from './ticket.module.css';

export const MAX_ATTACHMENT_FILES = 3;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const ALLOWED_ATTACHMENT_MIMES = ['application/pdf', 'image/jpeg', 'image/png'];
const ACCEPT_ATTR = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isAllowedFile(file) {
  if (ALLOWED_ATTACHMENT_MIMES.includes(file.type)) return true;
  if (!file.type && /\.(pdf|jpe?g|png)$/i.test(file.name)) return true;
  return false;
}

/**
 * Reusable pre-validated attachment picker (FE-08):
 * enforces ≤3 files, ≤5 MB each, PDF/JPG/PNG, and renders a removable list.
 *
 * @param {{id?: string, label?: string, files: File[], onChange: (files: File[]) => void, error?: string|null, onValidationError?: (msg: string|null) => void, disabled?: boolean}} props
 */
export default function FileDropField({
  id = 'ticket-attachments',
  label = 'Supporting Attachments (optional)',
  files = [],
  onChange,
  error = null,
  onValidationError,
  disabled = false,
}) {
  const [dragging, setDragging] = useState(false);

  function addFiles(incomingList) {
    const incoming = Array.from(incomingList ?? []);
    if (incoming.length === 0) return;

    const next = [...files];
    let validationMessage = null;

    for (const file of incoming) {
      if (!isAllowedFile(file)) {
        validationMessage = `${file.name} must be a PDF, JPG, or PNG file.`;
        continue;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        validationMessage = `${file.name} exceeds the 5 MB size limit.`;
        continue;
      }
      const duplicate = next.some(
        (existing) =>
          existing.name === file.name &&
          existing.size === file.size &&
          existing.lastModified === file.lastModified
      );
      if (duplicate) continue;

      if (next.length >= MAX_ATTACHMENT_FILES) {
        validationMessage = `You can attach at most ${MAX_ATTACHMENT_FILES} files.`;
        break;
      }
      next.push(file);
    }

    onValidationError?.(validationMessage);
    onChange(next);
  }

  function handleRemove(index) {
    const next = files.filter((_, idx) => idx !== index);
    onValidationError?.(null);
    onChange(next);
  }

  return (
    <FormField
      id={id}
      label={label}
      hint="Up to 3 files (PDF, JPG, PNG; max 5 MB each)."
      error={error}
    >
      <div
        className={classNames(styles.dropZone, dragging && styles.dropZoneActive)}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) addFiles(e.dataTransfer?.files);
        }}
      >
        <input
          id={id}
          type="file"
          multiple
          accept={ACCEPT_ATTR}
          disabled={disabled}
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {files.length > 0 ? (
        <ul className={styles.chosenList} aria-label="Selected files">
          {files.map((file, index) => (
            <li key={`${file.name}-${file.size}-${file.lastModified}`} className={styles.chosenItem}>
              <span className={styles.metaLine}>
                {file.name} ({formatBytes(file.size)})
              </span>
              <button
                type="button"
                className={styles.removeFileBtn}
                aria-label={`Remove ${file.name}`}
                disabled={disabled}
                onClick={() => handleRemove(index)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </FormField>
  );
}
