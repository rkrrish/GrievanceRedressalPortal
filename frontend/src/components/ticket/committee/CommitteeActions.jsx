import AccentCard from '../../ui/AccentCard';
import AssignControl from './AssignControl';
import PriorityControl from './PriorityControl';
import TransitionButtons from './TransitionButtons';
import styles from './committee.module.css';

/**
 * Committee workflow actions panel (FE-07).
 * Strictly driven by `ticket.actions` (no client-side FSM rules).
 *
 * @param {{ticket: object, reload: () => void}} props
 */
export default function CommitteeActions({ ticket, reload }) {
  const canAssign = Boolean(ticket.actions?.canAssign);
  const canChangePriority = Boolean(ticket.actions?.canChangePriority);
  const allowedTransitions = ticket.actions?.allowedTransitions ?? [];

  if (!canAssign && !canChangePriority && allowedTransitions.length === 0) {
    return null;
  }

  return (
    <AccentCard title="Committee Actions">
      <div className={styles.stack}>
        {canAssign ? <AssignControl ticket={ticket} onAssigned={reload} /> : null}
        {canChangePriority ? <PriorityControl ticket={ticket} onUpdated={reload} /> : null}
        {allowedTransitions.length > 0 ? (
          <TransitionButtons ticket={ticket} onTransitioned={reload} />
        ) : null}
      </div>
    </AccentCard>
  );
}
