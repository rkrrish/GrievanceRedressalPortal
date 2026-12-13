import styles from './Spinner.module.css';

export default function Spinner({ label = 'Loading…', size = 24, className = '' }) {
  return (
    <span className={`${styles.wrapper} ${className}`.trim()} role="status" aria-live="polite">
      <span className={styles.spinner} style={{ width: size, height: size }} aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </span>
  );
}
