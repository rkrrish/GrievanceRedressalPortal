import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { roleHome } from '../../utils/roleHome';
import Spinner from '../ui/Spinner';
import styles from './ProtectedRoute.module.css';

/**
 * Route guard (FE-01).
 *
 * - waits for the persisted session to re-validate;
 * - unauthenticated callers go to /login and keep the attempted path for
 *   return-to navigation;
 * - a pending forced password change traps every other route at
 *   /change-password;
 * - `roles` limits the subtree to the given roles, sending everyone else home.
 */
export default function ProtectedRoute({ roles = null, children = null }) {
  const { user, role, initialising, mustChangePassword } = useAuth();
  const location = useLocation();

  if (initialising) {
    return (
      <div className={styles.loading} data-testid="session-loading">
        <Spinner label="Checking your session…" />
      </div>
    );
  }

  if (!user) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/login" state={{ from }} replace />;
  }

  if (mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  if (Array.isArray(roles) && roles.length > 0 && !roles.includes(role)) {
    return <Navigate to={roleHome(role)} replace />;
  }

  return children ?? <Outlet />;
}
