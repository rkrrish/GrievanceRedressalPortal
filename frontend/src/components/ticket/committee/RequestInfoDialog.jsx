import { useEffect, useRef, useState } from 'react';
import { getApiError } from '../../../api/axiosClient';
import ticketsApi from '../../../api/tickets.api';
import Button from '../../ui/Button';
import FormField from '../../ui/FormField';
import InlineAlert from '../../ui/InlineAlert';
import Modal from '../../ui/Modal';
import styles from './committee.module.css';

const REASON_MIN = 15;
const REASON_MAX = 1000;

const REFRESH_ERROR_CODES = new Set([
  'TICKET_INVALID_TRANSITION',
  'TICKET_REOPEN_POLICY_VIOLATION',
  'RBAC_FORBIDDEN',
]);

/**
 * Reason modal for committee transitions with `requires: ['reason']` (FE-07):
 * e.g. `WAITING_FOR_INFORMATION` ("Request Info") or `REOPENED` ("Reopen").
 *
 * @param {{open: boolean, ticketId: string, toStatus: string, title: string, submitLabel: string, onClose: () => void, onTransitioned: () => void}} props
 */
export default function RequestInfoDialog({
  open,
  ticketId,
  toStatus,
  title,
  submitLabel,
  onClose,
  onTransitioned,
}) {
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setFieldError(null);
      setApiError(null);
    }
  }, [open]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlightRef.current) return;

    const trimmed = reason.trim();
    if (trimmed.length < REASON_MIN) {
      setFieldError(`Reason must be at least ${REASON_MIN} characters.`);
      return;
    }
    if (trimmed.length > REASON_MAX) {
      setFieldError(`Reason must be at most ${REASON_MAX} characters.`);
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setFieldError(null);
    setApiError(null);

    try {
      await ticketsApi.transition(ticketId, { toStatus, reason: trimmed });
      onClose();
      onTransitioned();
    } catch (err) {
      const parsed = getApiError(err);
      const detail = parsed.details?.find((d) => d.field === 'reason');
      if (detail) {
        setFieldError(detail.message);
      } else {
        setApiError(parsed.message);
      }
      if (REFRESH_ERROR_CODES.has(parsed.code)) {
        onTransitioned();
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title={title}
      onClose={submitting ? null : onClose}
      footer={
        <div className={styles.dialogFooter}>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="committee-reason-form"
            variant="primary"
            disabled={submitting}
          >
            {submitting ? 'Submitting…' : submitLabel}
          </Button>
        </div>
      }
    >
      <form id="committee-reason-form" className={styles.dialogBody} onSubmit={handleSubmit}>
        {apiError ? <InlineAlert variant="error">{apiError}</InlineAlert> : null}
        <FormField
          id="committee-transition-reason"
          label="Reason"
          hint={`Minimum ${REASON_MIN} characters.`}
          error={fieldError}
          required
        >
          <textarea
            id="committee-transition-reason"
            className={styles.textarea}
            value={reason}
            maxLength={REASON_MAX}
            disabled={submitting}
            placeholder="Provide clear details for this status change…"
            onChange={(e) => {
              setReason(e.target.value);
              if (fieldError) setFieldError(null);
            }}
          />
          <div className={styles.counterRow}>
            <span>
              {reason.length} / {REASON_MAX}
            </span>
          </div>
        </FormField>
      </form>
    </Modal>
  );
}
