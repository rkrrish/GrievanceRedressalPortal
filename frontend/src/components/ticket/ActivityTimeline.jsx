import AccentCard from '../ui/AccentCard';
import Button from '../ui/Button';
import InlineAlert from '../ui/InlineAlert';
import { STATUS_LABELS } from '../../constants/statuses';
import { formatDate } from '../../utils/formatDate';
import styles from './ticket.module.css';

function isSystemActor(actor) {
  return !actor || actor.role === 'SYSTEM' || actor.name === 'System';
}

function actorLabel(actor) {
  if (isSystemActor(actor)) return 'System';
  return actor.designation ? `${actor.name} (${actor.designation})` : actor.name;
}

function entryTitle(entry) {
  if (entry.type === 'ASSIGNMENT') {
    return `Assigned to ${actorLabel(entry.assignedTo)}`;
  }

  const toStatus = STATUS_LABELS[entry.toStatus] ?? entry.toStatus;
  if (!entry.fromStatus) return `Created as ${toStatus}`;
  return `Moved to ${toStatus}`;
}

/**
 * Activity timeline (FE-04, Design Reference Guide Page 5).
 *
 * Entries are the merged STATUS_CHANGE + ASSIGNMENT HistoryEntry DTOs from
 * `GET /tickets/:ticketId/history`. They are rendered chronologically (the API
 * already sorts ascending; the client sorts defensively) with IST timestamps.
 * A SYSTEM actor always reads "System". Extra pages are loaded on demand.
 *
 * @param {{entries?: array, meta?: object|null, error?: object|null,
 *   onLoadMore?: Function|null, loadingMore?: boolean}} props
 */
export default function ActivityTimeline({
  entries = [],
  meta = null,
  error = null,
  onLoadMore = null,
  loadingMore = false,
}) {
  const ordered = [...entries].sort(
    (left, right) => new Date(left.at).getTime() - new Date(right.at).getTime()
  );
  const hasMore = Boolean(meta && (meta.totalPages ?? 1) > (meta.page ?? 1));

  return (
    <AccentCard title="Activity Timeline">
      {error ? (
        <InlineAlert variant="error" title="Timeline unavailable">
          {error.message}
        </InlineAlert>
      ) : null}

      {ordered.length === 0 ? (
        <p className={styles.emptyText}>No activity recorded yet.</p>
      ) : (
        <ol className={styles.timeline} aria-label="Activity timeline">
          {ordered.map((entry, index) => (
            <li key={`${entry.type}-${entry.at}-${index}`} className={styles.timelineItem}>
              <p className={styles.timelineTitle}>{entryTitle(entry)}</p>
              <p className={styles.metaLine}>
                {actorLabel(entry.actor)} · <time dateTime={entry.at}>{formatDate(entry.at)}</time>
              </p>
              {entry.reason ? <p className={styles.timelineNote}>{entry.reason}</p> : null}
              {entry.note ? <p className={styles.timelineNote}>{entry.note}</p> : null}
            </li>
          ))}
        </ol>
      )}

      {hasMore && onLoadMore ? (
        <div className={styles.timelineFooter}>
          <Button variant="secondary" onClick={onLoadMore} disabled={loadingMore}>
            {loadingMore ? 'Loading…' : 'Load more activity'}
          </Button>
        </div>
      ) : null}
    </AccentCard>
  );
}
