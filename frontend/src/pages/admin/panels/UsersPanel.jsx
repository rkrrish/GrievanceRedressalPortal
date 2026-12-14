import { useEffect, useMemo, useState } from 'react';
import adminApi from '../../../api/admin.api';
import { getApiError } from '../../../api/axiosClient';
import { ROLES, ROLE_LABELS } from '../../../constants/roles';
import { classNames } from '../../../utils/classNames';
import Button from '../../../components/ui/Button';
import DataTable from '../../../components/ui/DataTable';
import FormField from '../../../components/ui/FormField';
import InlineAlert from '../../../components/ui/InlineAlert';
import PaginationBar from '../../../components/ui/PaginationBar';
import Spinner from '../../../components/ui/Spinner';
import ResetPasswordDialog from '../ResetPasswordDialog';
import UserFormDialog from '../UserFormDialog';
import UserStatusDialog from '../UserStatusDialog';
import styles from './UsersPanel.module.css';

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;
const ROLE_OPTIONS = Object.values(ROLES);

/**
 * User management panel (FE-09). Search is debounced, filters map 1:1 onto the
 * BE-04 query params, and every mutation goes through a dialog that mirrors the
 * D-17 rules.
 */
export default function UsersPanel() {
  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [role, setRole] = useState('');
  const [active, setActive] = useState('all');
  const [page, setPage] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);

  const [committees, setCommittees] = useState([]);
  const [committeesError, setCommitteesError] = useState(null);

  const [formDialog, setFormDialog] = useState({ open: false, mode: 'create', user: null });
  const [resetTarget, setResetTarget] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [notice, setNotice] = useState(null);

  // Debounce the free-text search; changing it always returns to page 1.
  useEffect(() => {
    const next = search.trim();
    if (next === debouncedSearch) return undefined;

    const timer = setTimeout(() => {
      setDebouncedSearch(next);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  // Committee names power both the table column and the dialog multi-select.
  useEffect(() => {
    let cancelled = false;

    adminApi
      .listCommittees()
      .then((items) => {
        if (!cancelled) setCommittees(items);
      })
      .catch((error) => {
        if (!cancelled) setCommitteesError(getApiError(error).message);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadUsers() {
      setLoading(true);
      setLoadError(null);

      try {
        const params = { page, limit: PAGE_SIZE };
        if (debouncedSearch) params.q = debouncedSearch;
        if (role) params.role = role;
        if (active !== 'all') params.isActive = active === 'true';

        const result = await adminApi.listUsers(params);
        if (cancelled) return;
        setUsers(result.items);
        setMeta(result.meta);
      } catch (error) {
        if (cancelled) return;
        setUsers([]);
        setMeta(null);
        setLoadError(getApiError(error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadUsers();

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, role, active, page, reloadToken]);

  const committeeNames = useMemo(
    () => new Map(committees.map((committee) => [committee.id, committee.name])),
    [committees]
  );

  function reload() {
    setReloadToken((token) => token + 1);
  }

  function handleRoleFilter(event) {
    setRole(event.target.value);
    setPage(1);
  }

  function handleActiveFilter(event) {
    setActive(event.target.value);
    setPage(1);
  }

  function handleFormSaved(saved, mode) {
    setFormDialog({ open: false, mode: 'create', user: null });
    setNotice({
      variant: 'success',
      message: `${saved?.name ?? 'User'} ${mode === 'create' ? 'created' : 'updated'}.`,
    });
    reload();
  }

  function handleResetDone(user) {
    setResetTarget(null);
    setNotice({
      variant: 'success',
      message: `Temporary password set for ${user.name}. It will not be shown again.`,
    });
  }

  function handleStatusDone(user) {
    setStatusTarget(null);
    setNotice({
      variant: 'success',
      message: `${user.name} is now ${user.isActive ? 'active' : 'inactive'}.`,
    });
    reload();
  }

  const columns = [
    { key: 'name', header: 'Name' },
    { key: 'email', header: 'Email' },
    {
      key: 'role',
      header: 'Role',
      render: (user) => ROLE_LABELS[user.role] ?? user.role,
    },
    {
      key: 'committees',
      header: 'Committees',
      render: (user) =>
        user.committeeIds?.length
          ? user.committeeIds.map((id) => committeeNames.get(id) ?? id).join(', ')
          : '—',
    },
    {
      key: 'status',
      header: 'Status',
      render: (user) => (
        <span className={user.isActive ? styles.statusActive : styles.statusInactive}>
          {user.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (user) => (
        <div className={styles.rowActions}>
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => setFormDialog({ open: true, mode: 'edit', user })}
          >
            Edit
          </button>
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => setResetTarget(user)}
          >
            Reset PW
          </button>
          <button
            type="button"
            className={classNames(
              styles.actionButton,
              styles.destructive,
              user.isActive && 'destructive-spacing'
            )}
            onClick={() => setStatusTarget(user)}
          >
            {user.isActive ? 'Deactivate' : 'Reactivate'}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <h2 className={styles.title}>User Accounts</h2>
        <Button onClick={() => setFormDialog({ open: true, mode: 'create', user: null })}>
          + Create User
        </Button>
      </div>

      <div className={styles.filters}>
        <FormField id="admin-user-search" label="Search">
          <input
            id="admin-user-search"
            type="search"
            placeholder="Name or email…"
            autoComplete="off"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </FormField>

        <FormField id="admin-user-role" label="Role">
          <select id="admin-user-role" value={role} onChange={handleRoleFilter}>
            <option value="">All Roles</option>
            {ROLE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {ROLE_LABELS[option] ?? option}
              </option>
            ))}
          </select>
        </FormField>

        <FormField id="admin-user-active" label="Status">
          <select id="admin-user-active" value={active} onChange={handleActiveFilter}>
            <option value="all">All</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </FormField>
      </div>

      {notice ? (
        <InlineAlert
          variant={notice.variant}
          title={notice.variant === 'success' ? 'Done' : 'Error'}
        >
          {notice.message}
        </InlineAlert>
      ) : null}

      {committeesError ? (
        <InlineAlert variant="error" title="Committees unavailable">
          {committeesError}
        </InlineAlert>
      ) : null}

      {loadError ? (
        <InlineAlert variant="error" title="Could not load users">
          {loadError}
        </InlineAlert>
      ) : null}

      {loading ? (
        <Spinner label="Loading users…" />
      ) : (
        <DataTable
          columns={columns}
          rows={users}
          rowKey={(user) => user.id}
          emptyMessage="No users match these filters."
        />
      )}

      {meta ? (
        <PaginationBar page={meta.page ?? page} totalPages={meta.totalPages ?? 1} onChange={setPage} />
      ) : null}

      <UserFormDialog
        open={formDialog.open}
        mode={formDialog.mode}
        user={formDialog.user}
        committees={committees}
        onClose={() => setFormDialog((current) => ({ ...current, open: false }))}
        onSaved={handleFormSaved}
      />

      <ResetPasswordDialog
        open={Boolean(resetTarget)}
        user={resetTarget}
        onClose={() => setResetTarget(null)}
        onDone={handleResetDone}
      />

      <UserStatusDialog
        open={Boolean(statusTarget)}
        user={statusTarget}
        onClose={() => setStatusTarget(null)}
        onDone={handleStatusDone}
      />
    </div>
  );
}
