import { NavLink, Outlet } from 'react-router-dom';
import { classNames } from '../../utils/classNames';
import { ADMIN_PANELS } from './adminPanels';
import styles from './AdminWorkspace.module.css';

/**
 * Admin workspace shell (FE-09, Design Reference Guide Page 6): navy split-panel
 * navigation on the left, white content panel on the right.
 *
 * The panel list comes from the registry so FE-10/FE-11 can add tabs without
 * touching this shell (Addendum D-26).
 */
export default function AdminWorkspace() {
  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className="page-title">System Administration</h1>
        <p className="page-subtitle">
          Manage institutional accounts, grievance categories, and audit records.
        </p>
      </header>

      <div className={styles.workspace}>
        <aside className={styles.sidebar}>
          <nav aria-label="Admin sections" className={styles.panelNav}>
            {ADMIN_PANELS.map((panel) => (
              <NavLink
                key={panel.path}
                to={`/admin/${panel.path}`}
                className={({ isActive }) =>
                  classNames(styles.panelLink, isActive && styles.panelLinkActive)
                }
              >
                {panel.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <section className={styles.panelContent}>
          <Outlet />
        </section>
      </div>
    </div>
  );
}
