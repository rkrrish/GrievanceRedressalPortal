import { Link, NavLink } from 'react-router-dom';
import { Landmark, LogOut } from 'lucide-react';
import { classNames } from '../../utils/classNames';
import { roleHome } from '../../utils/roleHome';
import styles from './InstitutionalHeader.module.css';

/**
 * Institutional banner + role nav (Design Reference Guide §4.3.2).
 * `navDisabled` keeps the D-26 links visible but inert while a forced password
 * change is pending; Logout stays available (Addendum D-16).
 */
export default function InstitutionalHeader({
  user = null,
  navItems = [],
  onLogout = null,
  navDisabled = false,
}) {
  return (
    <header className={styles.header} data-testid="institutional-header">
      <div className={styles.topBar}>
        <Link to={user ? roleHome(user.role) : '/login'} className={styles.brand}>
          <span className={styles.logoBadge} aria-hidden="true">
            <Landmark size={24} strokeWidth={1.75} />
          </span>
          <span className={styles.brandText}>
            <span className={styles.portalTitle}>Resolve-with-0</span>
            <span className={styles.portalSubtitle}>Grievance Redressal Portal</span>
          </span>
        </Link>

        {user || onLogout ? (
          <div className={styles.userArea}>
            {user ? (
              <Link to="/profile" className={styles.userName}>
                {user.name}
              </Link>
            ) : null}
            {onLogout ? (
              <button type="button" className={styles.logout} onClick={onLogout}>
                <LogOut size={16} aria-hidden="true" />
                Logout
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {navItems.length > 0 ? (
        <nav className={styles.navBar} aria-label="Primary navigation">
          <div className={styles.navInner}>
            {navItems.map((item) =>
              navDisabled ? (
                <span
                  key={item.key}
                  className={classNames(styles.navLink, styles.navLinkDisabled)}
                  aria-disabled="true"
                >
                  {item.label}
                </span>
              ) : (
                <NavLink
                  key={item.key}
                  to={item.to}
                  className={({ isActive }) =>
                    classNames(styles.navLink, isActive && styles.navLinkActive)
                  }
                >
                  {item.label}
                </NavLink>
              )
            )}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
