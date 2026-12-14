import { useRef, useState } from 'react';
import { getApiError } from '../../../api/axiosClient';
import ticketsApi from '../../../api/tickets.api';
import { formatDate } from '../../../utils/formatDate';
import AccentCard from '../../ui/AccentCard';
import Button from '../../ui/Button';
import InlineAlert from '../../ui/InlineAlert';
import Modal from '../../ui/Modal';
import FeedbackForm from './FeedbackForm';
import ReopenDialog from './ReopenDialog';
import styles from './complainant.module.css';

/**
 * Complainant resolution & feedback panel (FE-06).
 * Driven exclusively by `ticket.actions` (no hard-coded 7-day logic).
 *
 * @param {{ticket: object, reload: () => void}} props
 */
export default function ComplainantActions({ ticket, reload }) {
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState(null);
  const closeInFlightRef = useRef(false);

  const allowedTransitions = ticket.actions?.allowedTransitions ?? [];
  const canClose = allowedTransitions.some((t) => t.toStatus === 'CLOSED');
  const canReopen = allowedTransitions.some((t) => t.toStatus === 'REOPENED');
  const canSubmitFeedback = Boolean(ticket.actions?.canSubmitFeedback);
  const existingFeedback = ticket.feedback;

  if (!canClose && !canReopen && !canSubmitFeedback && !existingFeedback) {
    return null;
  }

  async function handleConfirmClose() {
    if (closeInFlightRef.current) return;
    closeInFlightRef.current = true;
    setClosing(true);
    setCloseError(null);

    try {
      await ticketsApi.transition(ticket.id, { toStatus: 'CLOSED' });
      setConfirmCloseOpen(false);
      reload();
    } catch (err) {
      setCloseError(getApiError(err).message);
    } finally {
      closeInFlightRef.current = false;
      setClosing(false);
    }
  }

  return (
    <AccentCard title="Resolution Actions">
      <div className={styles.stack}>
        {canClose || canReopen ? (
          <div className={styles.actionRow}>
            {canClose ? (
              <Button
                variant="primary"
                disabled={closing}
                onClick={() => {
                  setCloseError(null);
                  setConfirmCloseOpen(true);
                }}
              >
                Confirm &amp; Close
              </Button>
            ) : null}
            {canReopen ? (
              <Button
                variant="danger"
                className={canClose ? 'destructive-spacing' : ''}
                disabled={closing}
                onClick={() => setReopenOpen(true)}
              >
                Reopen Grievance
              </Button>
            ) : null}
          </div>
        ) : null}

        {canSubmitFeedback ? (
          <FeedbackForm key={ticket.id} ticket={ticket} onSubmitted={reload} />
        ) : existingFeedback ? (
          <div className={styles.readOnlyFeedback} aria-label="Submitted feedback">
            <span className={styles.ratingLabel}>Your Rating: {existingFeedback.rating} / 5</span>
            {existingFeedback.comment ? (
              <p className={styles.commentText}>{existingFeedback.comment}</p>
            ) : null}
            {existingFeedback.submittedAt ? (
              <span className={styles.metaText}>{formatDate(existingFeedback.submittedAt)}</span>
            ) : null}
          </div>
        ) : null}
      </div>

      <Modal
        open={confirmCloseOpen}
        title="Confirm & Close Grievance"
        onClose={closing ? null : () => setConfirmCloseOpen(false)}
        footer={
          <div className={styles.dialogFooter}>
            <Button
              variant="secondary"
              onClick={() => setConfirmCloseOpen(false)}
              disabled={closing}
            >
              Cancel
            </Button>
            <Button variant="primary" onClick={handleConfirmClose} disabled={closing}>
              {closing ? 'Closing…' : 'Confirm & Close'}
            </Button>
          </div>
        }
      >
        <div className={styles.dialogBody}>
          {closeError ? <InlineAlert variant="error">{closeError}</InlineAlert> : null}
          <p className={styles.dialogText}>
            Are you sure you want to close this grievance? Closed grievances cannot be reopened or
            replied to.
          </p>
        </div>
      </Modal>

      <ReopenDialog
        open={reopenOpen}
        ticketId={ticket.id}
        onClose={() => setReopenOpen(false)}
        onReopened={reload}
        onPolicyViolation={reload}
      />
    </AccentCard>
  );
}
