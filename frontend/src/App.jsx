import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AccentCard from './components/ui/AccentCard';
import { useAuth } from './context/AuthContext';
import { COMMITTEE_ROLES, COMPLAINANT_ROLES, ROLES } from './constants/roles';
import { navItemsForRole } from './constants/nav';
import { roleHome } from './utils/roleHome';
import GalleryPage from './pages/dev/GalleryPage';
import LoginPage from './pages/auth/LoginPage';
import ChangePasswordPage from './pages/auth/ChangePasswordPage';
import ProfilePage from './pages/profile/ProfilePage';

const GALLERY_ENABLED = import.meta.env.DEV;
const GALLERY_USER = { name: 'Gallery User', role: ROLES.STUDENT };

/** Clearly marked stub for a route owned by a later frontend ticket. */
function ComingSoon({ title, ticket }) {
  return (
    <AccentCard title={title}>
      <p className="page-subtitle">Coming in {ticket}.</p>
    </AccentCard>
  );
}

function HomeRedirect() {
  const { user, role, mustChangePassword } = useAuth();

  if (!user) return <Navigate to="/login" replace />;
  if (mustChangePassword) return <Navigate to="/change-password" replace />;
  return <Navigate to={roleHome(role)} replace />;
}

/** Authenticated frame: role-correct nav, disabled during a forced password change. */
function AppShell() {
  const { user, role, mustChangePassword, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <AppLayout
      user={user}
      navItems={navItemsForRole(role)}
      navDisabled={mustChangePassword}
      onLogout={handleLogout}
    />
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />

      {GALLERY_ENABLED ? (
        <Route
          path="/__gallery"
          element={
            <AppLayout
              user={GALLERY_USER}
              navItems={navItemsForRole(ROLES.STUDENT)}
              onLogout={() => {}}
            >
              <GalleryPage />
            </AppLayout>
          }
        />
      ) : null}

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/tickets/:ticketId" element={<ComingSoon title="Grievance Detail" ticket="FE-04" />} />

          <Route element={<ProtectedRoute roles={COMPLAINANT_ROLES} />}>
            <Route path="/dashboard" element={<ComingSoon title="My Grievances" ticket="FE-02" />} />
            <Route path="/tickets/new" element={<ComingSoon title="Submit a Grievance" ticket="FE-02" />} />
          </Route>

          <Route element={<ProtectedRoute roles={COMMITTEE_ROLES} />}>
            <Route path="/committee" element={<ComingSoon title="Committee Queue" ticket="FE-03" />} />
            <Route path="/committee/assigned" element={<ComingSoon title="Assigned to Me" ticket="FE-03" />} />
          </Route>

          <Route element={<ProtectedRoute roles={[ROLES.ADMIN]} />}>
            <Route path="/admin" element={<Navigate to="/admin/overview" replace />} />
            <Route path="/admin/overview" element={<ComingSoon title="System Overview" ticket="FE-09" />} />
            <Route path="/admin/users" element={<ComingSoon title="User Management" ticket="FE-09" />} />
            <Route path="/admin/categories" element={<ComingSoon title="Categories" ticket="FE-10" />} />
            <Route path="/admin/audit-logs" element={<ComingSoon title="Audit Logs" ticket="FE-11" />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
