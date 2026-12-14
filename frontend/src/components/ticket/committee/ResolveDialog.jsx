import { useEffect, useRef, useState } from 'react';
import { getApiError } from '../../../api/axiosClient';
import ticketsApi from '../../../api/tickets.api';
import Button from '../../ui/Button';
import FormField from '../../ui/FormField';
import InlineAlert from '../../ui/InlineAlert';
import Modal from '../../ui/Modal';
import styles from './committee.module.css';

const SUMMARY_MIN = 20;
const SUMMARY_MAX = 3000;

const REFRESH_ERROR_CODES = new Set(['TICKET_INVALID_TRANSITION', 'RBAC_FORBIDDEN']);

/**
 * Resolve grievance modal (FE-07): validates 20–3000 char `resolutionSummary`.
 *
 * @param {{open: boolean, ticketId: string, onClose: () => void, onResolved: () => void}} props
 */
export default function ResolveDialog({ open, ticketId, onClose, onResolved }) {
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [fieldError, setFieldError] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (open) {
      setResolutionSummary('');
      setFieldError(null);
      setApiError(null);
    }
  }, [open]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlightRef.current) return;

    const trimmed = resolutionSummary.trim();
    if (trimmed.length < SUMMARY_MIN) {
      setFieldError(`Resolution summary must be at least ${SUMMARY_MIN} characters.`);
      return;
    }
    if (trimmed.length > SUMMARY_MAX) {
      setFieldError(`Resolution summary must be at most ${SUMMARY_MAX} characters.`);
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setFieldError(null);
    setApiError(null);

    try {
      await ticketsApi.transition(ticketId, {
        toStatus: 'RESOLVED',
        resolutionSummary: trimmed,
      });
      onClose();
      onResolved();
    } catch (err) {
      const parsed = getApiError(err);
      const detail = parsed.details?.find((d) => d.field === 'resolutionSummary');
      if (detail) {
        setFieldError(detail.message);
      } else {
        setApiError(parsed.message);
      }
      if (REFRESH_ERROR_CODES.has(parsed.code)) {
        onResolved();
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Resolve Grievance"
      onClose={submitting ? null : onClose}
      footer={
        <div className={styles.dialogFooter}>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="resolve-grievance-form"
            variant="success"
            disabled={submitting}
          >
            {submitting ? 'Resolving…' : 'Confirm Resolve'}
          </Button>
        </div>
      }
    >
      <form id="resolve-grievance-form" className={styles.dialogBody} onSubmit={handleSubmit}>
        {apiError ? <InlineAlert variant="error">{apiError}</InlineAlert> : null}
        <FormField
          id="resolution-summary"
          label="Resolution Summary"
          hint={`Minimum ${SUMMARY_MIN} characters.`}
          error={fieldError}
          required
        >
          <textarea
            id="resolution-summary"
            className={styles.textarea}
            value={resolutionSummary}
            maxLength={SUMMARY_MAX}
            disabled={submitting}
            placeholder="Summarize the investigation and official resolution…"
            onChange={(e) => {
              setResolutionSummary(e.target.value);
              if (fieldError) setFieldError(null);
            }}
          />
          <div className={styles.counterRow}>
            <span>
              {resolutionSummary.length} / {SUMMARY_MAX}
            </span>
          </div>
        </FormField>
      </form>
    </Modal>
  );
}
