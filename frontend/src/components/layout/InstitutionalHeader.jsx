import { Link, NavLink } from 'react-router-dom';
import { Landmark, LogOut } from 'lucide-react';
import { classNames } from '../../utils/classNames';
import styles from './InstitutionalHeader.module.css';

export default function InstitutionalHeader({ user = null, navItems = [], onLogout = null }) {
  return (
    <header className={styles.header} data-testid="institutional-header">
      <div className={styles.topBar}>
        <Link to={user ? '/dashboard' : '/login'} className={styles.brand}>
          <span className={styles.logoBadge} aria-hidden="true">
            <Landmark size={24} strokeWidth={1.75} />
          </span>
          <span className={styles.brandText}>
            <span className={styles.portalTitle}>Resolve-with-0</span>
            <span className={styles.portalSubtitle}>Grievance Redressal Portal</span>
          </span>
        </Link>

        <div className={styles.userArea}>
          {user ? (
            <Link to="/profile" className={styles.userName}>
              {user.name}
            </Link>
          ) : (
            <span className={styles.userName}>Guest</span>
          )}
          {onLogout ? (
            <button type="button" className={styles.logout} onClick={onLogout}>
              <LogOut size={16} aria-hidden="true" />
              Logout
            </button>
          ) : null}
        </div>
      </div>

      {navItems.length > 0 ? (
        <nav className={styles.navBar} aria-label="Primary navigation">
          <div className={styles.navInner}>
            {navItems.map((item) => (
              <NavLink
                key={item.key}
                to={item.to}
                className={({ isActive }) =>
                  classNames(styles.navLink, isActive && styles.navLinkActive)
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
