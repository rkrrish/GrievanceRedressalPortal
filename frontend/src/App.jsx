import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import GalleryPage from './pages/dev/GalleryPage';
import { ROLES } from './constants/roles';
import { navItemsForRole } from './constants/nav';

const GALLERY_ENABLED = import.meta.env.DEV;

const GALLERY_USER = { name: 'Gallery User', role: ROLES.STUDENT };

function ScaffoldPlaceholder() {
  return (
    <div>
      <h1 className="page-title">Resolve-with-0</h1>
      <p className="page-subtitle">Frontend scaffolding is ready for the next ticket.</p>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={GALLERY_ENABLED ? '/__gallery' : '/login'} replace />}
      />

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

      <Route
        path="*"
        element={
          <AppLayout user={null} navItems={[]}>
            <ScaffoldPlaceholder />
          </AppLayout>
        }
      />
    </Routes>
  );
}
