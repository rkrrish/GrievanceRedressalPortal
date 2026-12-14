import { createElement } from 'react';
import AdminPanelStub from './AdminPanelStub';
import UsersPanel from './panels/UsersPanel';

/**
 * Admin workspace panel registry (Addendum D-26).
 *
 * The shell (`AdminWorkspace`) only maps over this list and renders `<Outlet/>`;
 * later tickets register their panel here instead of editing the shell:
 *   FE-10 → categories, FE-11 → overview + audit-logs.
 *
 * Shape: { path: string (relative to /admin), label: string, element: ReactElement }
 */
export const ADMIN_PANELS = [
  {
    path: 'overview',
    label: 'Overview',
    element: createElement(AdminPanelStub, { title: 'System Stats', ticket: 'FE-11' }),
  },
  {
    path: 'users',
    label: 'User Management',
    element: createElement(UsersPanel),
  },
  {
    path: 'categories',
    label: 'Categories',
    element: createElement(AdminPanelStub, { title: 'Categories', ticket: 'FE-10' }),
  },
  {
    path: 'audit-logs',
    label: 'Audit Logs',
    element: createElement(AdminPanelStub, { title: 'Audit Logs', ticket: 'FE-11' }),
  },
];

export default ADMIN_PANELS;
