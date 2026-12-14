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
import ComplainantDashboard from './pages/complainant/ComplainantDashboard';
import NewGrievancePage from './pages/complainant/NewGrievancePage';
import AdminWorkspace from './pages/admin/AdminWorkspace';
import { ADMIN_PANELS } from './pages/admin/adminPanels';
import CommitteeDashboard from './pages/committee/CommitteeDashboard';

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
            <Route path="/dashboard" element={<ComplainantDashboard />} />
            <Route path="/tickets/new" element={<NewGrievancePage />} />
          </Route>

          <Route element={<ProtectedRoute roles={COMMITTEE_ROLES} />}>
            <Route path="/committee" element={<CommitteeDashboard />} />
            <Route path="/committee/assigned" element={<CommitteeDashboard />} />
          </Route>

          <Route element={<ProtectedRoute roles={[ROLES.ADMIN]} />}>
            <Route path="/admin" element={<AdminWorkspace />}>
              <Route index element={<Navigate to="/admin/overview" replace />} />
              {ADMIN_PANELS.map((panel) => (
                <Route key={panel.path} path={panel.path} element={panel.element} />
              ))}
            </Route>
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
