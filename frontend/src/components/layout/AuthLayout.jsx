import InstitutionalHeader from './InstitutionalHeader';
import styles from './AuthLayout.module.css';

/**
 * Unauthenticated frame (Design Reference Guide §4.4 Page 1): the navy
 * institutional banner above a dotted canvas, with no role nav or footer.
 */
export default function AuthLayout({ children }) {
  return (
    <div className={styles.shell}>
      <InstitutionalHeader />
      <main className={styles.main}>{children}</main>
    </div>
  );
}
