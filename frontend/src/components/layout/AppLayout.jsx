import { Outlet } from 'react-router-dom';
import InstitutionalHeader from './InstitutionalHeader';
import InstitutionalFooter from './InstitutionalFooter';
import styles from './AppLayout.module.css';

/**
 * Persistent institutional frame: navy header + role nav, dotted canvas for
 * page content, dark 3-column footer. Auth state is injected by the caller —
 * this component contains no auth logic.
 */
export default function AppLayout({
  user = null,
  navItems = [],
  onLogout = null,
  navDisabled = false,
  children = null,
}) {
  return (
    <div className={styles.shell}>
      <InstitutionalHeader
        user={user}
        navItems={navItems}
        onLogout={onLogout}
        navDisabled={navDisabled}
      />
      <main className={styles.canvas} data-testid="app-canvas">
        <div className={styles.content}>{children ?? <Outlet />}</div>
      </main>
      <InstitutionalFooter />
    </div>
  );
}
