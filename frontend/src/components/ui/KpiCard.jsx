import { Children } from 'react';
import { classNames } from '../../utils/classNames';
import styles from './KpiCard.module.css';

const MAX_KPI_CARDS = 4;

export default function KpiCard({ label, value, tone = 'default', className = '' }) {
  return (
    <div className={classNames(styles.card, styles[tone], className)}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>{value}</span>
    </div>
  );
}

/**
 * Horizontal KPI row, capped at four cards (Miller's Law, §4.2).
 * Accepts either `items=[{ key, label, value, tone }]` or children.
 */
export function KpiCardRow({ items = null, children = null, className = '' }) {
  const count = items ? items.length : Children.count(children);

  if (import.meta.env.MODE !== 'production' && count > MAX_KPI_CARDS) {
    console.warn(
      `[KpiCardRow] ${count} KPI cards supplied; at most ${MAX_KPI_CARDS} are allowed (§4.2).`
    );
  }

  return (
    <div className={classNames(styles.row, className)}>
      {items
        ? items.map((item) => (
            <KpiCard key={item.key} label={item.label} value={item.value} tone={item.tone} />
          ))
        : children}
    </div>
  );
}
