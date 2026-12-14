import CalloutBox from '../ui/CalloutBox';
import { formatDate } from '../../utils/formatDate';
import styles from './ticket.module.css';

/**
 * Official resolution callout (FE-04, Design Reference Guide Page 5).
 *
 * Renders nothing until the ticket has a resolution: the API returns
 * `resolution: null` for tickets that were never resolved.
 *
 * @param {{resolution: {summary: string|null, resolvedBy: object|null, resolvedAt: string}|null}} props
 */
export default function ResolutionCallout({ resolution }) {
  if (!resolution) return null;

  const resolver = resolution.resolvedBy;
  const resolverLabel = resolver?.name
    ? `${resolver.name}${resolver.designation ? ` (${resolver.designation})` : ''}`
    : 'System';

  return (
    <CalloutBox title="Official Resolution" className={styles.resolution}>
      <p className={styles.resolutionSummary}>{resolution.summary ?? 'No summary recorded.'}</p>
      <p className={styles.metaLine}>
        Resolved by {resolverLabel} · {formatDate(resolution.resolvedAt)}
      </p>
    </CalloutBox>
  );
}
