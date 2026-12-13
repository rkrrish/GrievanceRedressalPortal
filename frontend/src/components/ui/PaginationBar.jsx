import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './PaginationBar.module.css';

export default function PaginationBar({
  page = 1,
  totalPages = 1,
  onChange = () => {},
  className = '',
}) {
  const safeTotal = Math.max(1, totalPages);
  const canPrevious = page > 1;
  const canNext = page < safeTotal;

  return (
    <nav className={`${styles.bar} ${className}`.trim()} aria-label="Pagination">
      <button
        type="button"
        className={styles.button}
        onClick={() => onChange(page - 1)}
        disabled={!canPrevious}
      >
        <ChevronLeft size={16} aria-hidden="true" />
        Previous
      </button>
      <span className={styles.status} aria-live="polite">
        Page {page} of {safeTotal}
      </span>
      <button
        type="button"
        className={styles.button}
        onClick={() => onChange(page + 1)}
        disabled={!canNext}
      >
        Next
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}
