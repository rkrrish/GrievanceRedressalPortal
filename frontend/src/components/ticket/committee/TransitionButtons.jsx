import { useRef, useState } from 'react';
import { getApiError } from '../../../api/axiosClient';
import ticketsApi from '../../../api/tickets.api';
import { STATUS_LABELS } from '../../../constants/statuses';
import Button from '../../ui/Button';
import InlineAlert from '../../ui/InlineAlert';
import RequestInfoDialog from './RequestInfoDialog';
import ResolveDialog from './ResolveDialog';
import styles from './committee.module.css';

const REFRESH_ERROR_CODES = new Set([
  'TICKET_INVALID_TRANSITION',
  'RBAC_FORBIDDEN',
  'TICKET_CLOSED',
]);

function transitionLabel(toStatus, currentStatus) {
  switch (toStatus) {
    case 'UNDER_REVIEW':
      return 'Review';
    case 'IN_PROGRESS':
      return currentStatus === 'WAITING_FOR_INFORMATION' ? 'Resume' : 'Move to In Progress';
    case 'WAITING_FOR_INFORMATION':
      return 'Request Info';
    case 'RESOLVED':
      return 'Resolve Grievance';
    case 'REOPENED':
      return 'Reopen';
    default:
      return STATUS_LABELS[toStatus] ?? toStatus;
  }
}

/**
 * Renders one button per `actions.allowedTransitions` entry (FE-07).
 *
 * @param {{ticket: object, onTransitioned: () => void}} props
 */
export default function TransitionButtons({ ticket, onTransitioned }) {
  const [reasonModal, setReasonModal] = useState(null);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState(null);
  const [apiError, setApiError] = useState(null);
  const inFlightRef = useRef(false);

  const transitions = ticket.actions?.allowedTransitions ?? [];
  if (transitions.length === 0) return null;

  async function handleDirectTransition(toStatus) {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setPendingStatus(toStatus);
    setApiError(null);

    try {
      await ticketsApi.transition(ticket.id, { toStatus });
      onTransitioned();
    } catch (err) {
      const parsed = getApiError(err);
      setApiError(parsed.message);
      if (REFRESH_ERROR_CODES.has(parsed.code)) {
        onTransitioned();
      }
    } finally {
      inFlightRef.current = false;
      setPendingStatus(null);
    }
  }

  function handleClick(entry) {
    setApiError(null);
    const requires = entry.requires ?? [];
    if (requires.includes('resolutionSummary')) {
      setResolveOpen(true);
      return;
    }
    if (requires.includes('reason')) {
      const label = transitionLabel(entry.toStatus, ticket.status);
      setReasonModal({
        toStatus: entry.toStatus,
        title: entry.toStatus === 'WAITING_FOR_INFORMATION' ? 'Request Information' : label,
        submitLabel: label,
      });
      return;
    }
    handleDirectTransition(entry.toStatus);
  }

  return (
    <div className={styles.transitionList}>
      <span className={styles.transitionLabel}>Change Status</span>
      {apiError ? <InlineAlert variant="error">{apiError}</InlineAlert> : null}
      <div className={styles.transitionButtons}>
        {transitions.map((entry) => {
          const isResolve = entry.toStatus === 'RESOLVED';
          const label = transitionLabel(entry.toStatus, ticket.status);
          return (
            <Button
              key={entry.toStatus}
              variant={isResolve ? 'success' : 'secondary'}
              className={isResolve ? 'destructive-spacing' : ''}
              disabled={Boolean(pendingStatus)}
              onClick={() => handleClick(entry)}
            >
              {pendingStatus === entry.toStatus ? 'Updating…' : label}
            </Button>
          );
        })}
      </div>

      <ResolveDialog
        open={resolveOpen}
        ticketId={ticket.id}
        onClose={() => setResolveOpen(false)}
        onResolved={onTransitioned}
      />

      <RequestInfoDialog
        open={Boolean(reasonModal)}
        ticketId={ticket.id}
        toStatus={reasonModal?.toStatus ?? ''}
        title={reasonModal?.title ?? 'Update Status'}
        submitLabel={reasonModal?.submitLabel ?? 'Submit'}
        onClose={() => setReasonModal(null)}
        onTransitioned={onTransitioned}
      />
    </div>
  );
}
