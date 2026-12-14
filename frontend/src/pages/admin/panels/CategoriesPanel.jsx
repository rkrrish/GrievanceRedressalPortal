import { useEffect, useMemo, useState } from 'react';
import adminApi from '../../../api/admin.api';
import catalogApi from '../../../api/catalog.api';
import { getApiError } from '../../../api/axiosClient';
import { PRIORITY_LABELS } from '../../../constants/statuses';
import { classNames } from '../../../utils/classNames';
import Button from '../../../components/ui/Button';
import DataTable from '../../../components/ui/DataTable';
import InlineAlert from '../../../components/ui/InlineAlert';
import Modal from '../../../components/ui/Modal';
import Spinner from '../../../components/ui/Spinner';
import CategoryFormDialog from './CategoryFormDialog';
import styles from './CategoriesPanel.module.css';

/** D-25 caps a list page at 50; the seeded catalog comfortably fits one page. */
const CATEGORY_LIMIT = 50;
const DESCRIPTION_MAX_LENGTH = 60;

function truncate(text, max = DESCRIPTION_MAX_LENGTH) {
  if (!text) return '—';
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * Grievance category management (FE-10): ADMIN lists active *and* inactive
 * categories, creates them, edits name/priority/description and toggles active
 * status with confirmation.
 *
 * Addendum D-12: committees are seed-managed in the prototype, so this panel
 * deliberately offers no committee create/edit UI — it only reads the
 * committee list to map a category to one of the four seeded committees.
 */
export default function CategoriesPanel() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [committees, setCommittees] = useState([]);
  const [committeesError, setCommitteesError] = useState(null);

  const [formDialog, setFormDialog] = useState({ open: false, mode: 'create', category: null });
  const [statusTarget, setStatusTarget] = useState(null);
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadCategories() {
      setLoading(true);
      setLoadError(null);

      try {
        // D.2/G-05: includeInactive is honoured for ADMIN; other roles never see it.
        const items = await catalogApi.categories({
          includeInactive: true,
          limit: CATEGORY_LIMIT,
        });
        if (!cancelled) setCategories(Array.isArray(items) ? items : []);
      } catch (error) {
        if (cancelled) return;
        setCategories([]);
        setLoadError(getApiError(error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadCategories();

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  useEffect(() => {
    let cancelled = false;

    catalogApi
      .listCommittees()
      .then((items) => {
        if (!cancelled) setCommittees(Array.isArray(items) ? items : []);
      })
      .catch((error) => {
        if (!cancelled) setCommitteesError(getApiError(error).message);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const committeeNames = useMemo(
    () => new Map(committees.map((committee) => [committee.id, committee.name])),
    [committees]
  );

  function reload() {
    setReloadToken((token) => token + 1);
  }

  function committeeName(category) {
    return category.committee?.name ?? committeeNames.get(category.committeeId) ?? '—';
  }

  function handleSaved(saved, mode) {
    setFormDialog({ open: false, mode: 'create', category: null });
    if (!saved) return;

    setCategories((current) =>
      mode === 'create'
        ? [saved, ...current]
        : current.map((category) => (category.id === saved.id ? saved : category))
    );
    setNotice({
      variant: 'success',
      message: `${saved.name} ${mode === 'create' ? 'created' : 'updated'}.`,
    });
  }

  function openStatusDialog(category) {
    setStatusError(null);
    setStatusTarget(category);
  }

  async function confirmStatusChange() {
    if (!statusTarget) return;

    setStatusSaving(true);
    setStatusError(null);
    try {
      const saved = await adminApi.updateCategory(statusTarget.id, {
        isActive: !statusTarget.isActive,
      });
      setCategories((current) =>
        current.map((category) => (category.id === saved.id ? saved : category))
      );
      setNotice({
        variant: 'success',
        message: `${saved.name} is now ${saved.isActive ? 'active' : 'inactive'}.`,
      });
      setStatusTarget(null);
    } catch (error) {
      setStatusError(getApiError(error).message);
    } finally {
      setStatusSaving(false);
    }
  }

  /** Inactive rows keep the full information but render in muted text (AC-1). */
  function renderText(category, content, title) {
    return (
      <span className={category.isActive ? undefined : styles.inactiveText} title={title}>
        {content}
      </span>
    );
  }

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (category) => renderText(category, category.name),
    },
    {
      key: 'committee',
      header: 'Committee',
      render: (category) => renderText(category, committeeName(category)),
    },
    {
      key: 'defaultPriority',
      header: 'Default Priority',
      render: (category) =>
        renderText(category, PRIORITY_LABELS[category.defaultPriority] ?? category.defaultPriority),
    },
    {
      key: 'status',
      header: 'Status',
      render: (category) => (
        <span className={category.isActive ? styles.statusActive : styles.statusInactive}>
          {category.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      render: (category) =>
        renderText(category, truncate(category.description), category.description ?? undefined),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (category) => (
        <div className={styles.rowActions}>
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => setFormDialog({ open: true, mode: 'edit', category })}
          >
            Edit
          </button>
          <button
            type="button"
            className={classNames(
              styles.actionButton,
              category.isActive && styles.destructive,
              category.isActive && 'destructive-spacing'
            )}
            onClick={() => openStatusDialog(category)}
          >
            {category.isActive ? 'Deactivate' : 'Activate'}
          </button>
        </div>
      ),
    },
  ];

  const deactivating = Boolean(statusTarget?.isActive);

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <h2 className={styles.title}>Grievance Categories</h2>
        <Button onClick={() => setFormDialog({ open: true, mode: 'create', category: null })}>
          + Create Category
        </Button>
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
        <InlineAlert variant="error" title="Could not load categories">
          {loadError}
        </InlineAlert>
      ) : null}

      {loading ? (
        <Spinner label="Loading categories…" />
      ) : (
        <DataTable
          columns={columns}
          rows={categories}
          rowKey={(category) => category.id}
          emptyMessage="No categories yet."
        />
      )}

      {loadError && !loading ? (
        <div>
          <Button variant="secondary" onClick={reload}>
            Retry
          </Button>
        </div>
      ) : null}

      <CategoryFormDialog
        open={formDialog.open}
        mode={formDialog.mode}
        category={formDialog.category}
        committees={committees}
        onClose={() => setFormDialog((current) => ({ ...current, open: false }))}
        onSaved={handleSaved}
      />

      <Modal
        open={Boolean(statusTarget)}
        title={deactivating ? 'Deactivate Category' : 'Activate Category'}
        onClose={statusSaving ? null : () => setStatusTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setStatusTarget(null)} disabled={statusSaving}>
              Cancel
            </Button>
            <Button
              variant={deactivating ? 'danger' : 'success'}
              onClick={confirmStatusChange}
              disabled={statusSaving}
            >
              {statusSaving ? 'Working…' : deactivating ? 'Deactivate' : 'Activate'}
            </Button>
          </>
        }
      >
        <div className={styles.notice}>
          {statusError ? (
            <InlineAlert variant="error" title="Action not allowed">
              {statusError}
            </InlineAlert>
          ) : null}
          <p className={styles.noticeText}>
            {deactivating
              ? `${statusTarget?.name ?? 'This category'} will stop appearing on the grievance form. Existing tickets keep their category.`
              : `${statusTarget?.name ?? 'This category'} will be available again for new grievances.`}
          </p>
        </div>
      </Modal>
    </div>
  );
}
