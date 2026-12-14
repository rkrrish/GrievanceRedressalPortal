import { useEffect, useRef, useState } from 'react';
import { getApiError } from '../../../api/axiosClient';
import ticketsApi from '../../../api/tickets.api';
import Button from '../../ui/Button';
import FormField from '../../ui/FormField';
import InlineAlert from '../../ui/InlineAlert';
import Modal from '../../ui/Modal';
import styles from './complainant.module.css';

const REASON_MIN = 15;
const REASON_MAX = 1000;

/**
 * Reopen grievance modal (FE-06): validates 15–1000 char reason, handles
 * 409 TICKET_REOPEN_POLICY_VIOLATION by displaying the server message and
 * refreshing the parent ticket state.
 *
 * @param {{open: boolean, ticketId: string, onClose: () => void, onReopened: () => void, onPolicyViolation?: () => void}} props
 */
export default function ReopenDialog({
  open,
  ticketId,
  onClose,
  onReopened,
  onPolicyViolation,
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
      await ticketsApi.transition(ticketId, { toStatus: 'REOPENED', reason: trimmed });
      onClose();
      onReopened();
    } catch (err) {
      const parsed = getApiError(err);
      const detail = parsed.details?.find((d) => d.field === 'reason');
      if (detail) {
        setFieldError(detail.message);
      } else {
        setApiError(parsed.message);
      }
      if (parsed.code === 'TICKET_REOPEN_POLICY_VIOLATION') {
        onPolicyViolation?.();
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Reopen Grievance"
      onClose={submitting ? null : onClose}
      footer={
        <div className={styles.dialogFooter}>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="reopen-grievance-form"
            variant="danger"
            className="destructive-spacing"
            disabled={submitting}
          >
            {submitting ? 'Reopening…' : 'Confirm Reopen'}
          </Button>
        </div>
      }
    >
      <form id="reopen-grievance-form" className={styles.dialogBody} onSubmit={handleSubmit}>
        {apiError ? <InlineAlert variant="error">{apiError}</InlineAlert> : null}
        <FormField
          id="reopen-reason"
          label="Reason for reopening"
          hint={`Minimum ${REASON_MIN} characters.`}
          error={fieldError}
          required
        >
          <textarea
            id="reopen-reason"
            className={styles.textarea}
            value={reason}
            maxLength={REASON_MAX}
            disabled={submitting}
            placeholder="Explain why this grievance needs further review…"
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
