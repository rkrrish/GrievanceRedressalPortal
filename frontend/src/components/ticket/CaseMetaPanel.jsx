import AccentCard from '../ui/AccentCard';
import StatusText from '../ui/StatusText';
import { PRIORITY_LABELS } from '../../constants/statuses';
import { formatDate } from '../../utils/formatDate';
import styles from './ticket.module.css';

function actorLabel(actor) {
  if (!actor?.name) return 'System';
  return actor.designation ? `${actor.name} (${actor.designation})` : actor.name;
}

/**
 * Case metadata panel (FE-04, Design Reference Guide Page 5): current status,
 * priority, assignee (or "Unassigned"), reopen count when > 0 and the feedback
 * summary when the complainant has submitted one.
 *
 * @param {{ticket: object}} props
 */
export default function CaseMetaPanel({ ticket }) {
  const feedback = ticket.feedback;

  return (
    <AccentCard title="Case Metadata">
      <dl className={styles.metaList}>
        <div className={styles.fact}>
          <dt>Current Status</dt>
          <dd>
            <StatusText status={ticket.status} />
          </dd>
        </div>
        <div className={styles.fact}>
          <dt>Priority</dt>
          <dd className={ticket.priority === 'URGENT' ? styles.urgent : undefined}>
            {PRIORITY_LABELS[ticket.priority] ?? ticket.priority}
          </dd>
        </div>
        <div className={styles.fact}>
          <dt>Assigned To</dt>
          <dd>{ticket.assignee ? actorLabel(ticket.assignee) : 'Unassigned'}</dd>
        </div>
        {ticket.reopenCount > 0 ? (
          <div className={styles.fact}>
            <dt>Reopen Count</dt>
            <dd>{ticket.reopenCount}</dd>
          </div>
        ) : null}
        {feedback ? (
          <div className={styles.fact}>
            <dt>Feedback</dt>
            <dd>
              {feedback.rating}/5
              {feedback.comment ? (
                <span className={styles.feedbackComment}>{feedback.comment}</span>
              ) : null}
              <span className={styles.metaLine}>{formatDate(feedback.submittedAt)}</span>
            </dd>
          </div>
        ) : null}
      </dl>
    </AccentCard>
  );
}
