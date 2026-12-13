import { STATUS_LABELS } from '../../constants/statuses';
import { classNames } from '../../utils/classNames';
import styles from './StatusText.module.css';

/**
 * High-contrast status text. Deliberately not a decorative pill or badge.
 */
export default function StatusText({ status, className = '' }) {
  const label = STATUS_LABELS[status] ?? status ?? '';

  return (
    <span
      className={classNames(styles.status, className)}
      data-status={status}
      data-testid="status-text"
    >
      {label}
    </span>
  );
}
