import { useEffect, useState } from 'react';
import adminApi from '../../api/admin.api';
import { getApiError } from '../../api/axiosClient';
import Button from '../../components/ui/Button';
import InlineAlert from '../../components/ui/InlineAlert';
import Modal from '../../components/ui/Modal';
import styles from './AdminDialogs.module.css';

const ERROR_MESSAGES = {
  USER_SELF_DEACTIVATION_FORBIDDEN: 'You cannot deactivate your own account.',
  ADMIN_LAST_ACTIVE_PROTECTED: 'At least one active administrator must remain.',
};

/**
 * Deactivate / reactivate confirmation (FE-09, D-17). Deactivation is
 * destructive, so it is confirmed and kept visually separate from the other
 * row actions; lockout errors stay inline in the dialog.
 */
export default function UserStatusDialog({
  open = false,
  user = null,
  onClose = () => {},
  onDone = () => {},
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;
    setSaving(false);
    setError(null);
  }, [open, user]);

  const deactivating = Boolean(user?.isActive);

  async function handleConfirm() {
    setSaving(true);
    setError(null);
    try {
      const updated = await adminApi.updateUser(user.id, { isActive: !user.isActive });
      onDone(updated);
    } catch (caught) {
      const apiError = getApiError(caught);
      setError(ERROR_MESSAGES[apiError.code] ?? apiError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open && Boolean(user)}
      title={deactivating ? 'Deactivate User' : 'Reactivate User'}
      onClose={saving ? null : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant={deactivating ? 'danger' : 'success'}
            onClick={handleConfirm}
            disabled={saving}
          >
            {saving ? 'Working…' : deactivating ? 'Deactivate' : 'Reactivate'}
          </Button>
        </>
      }
    >
      <div className={styles.notice}>
        {error ? (
          <InlineAlert variant="error" title="Action not allowed">
            {error}
          </InlineAlert>
        ) : null}

        <p className={styles.noticeText}>
          {deactivating
            ? `${user?.name ?? 'This user'} will be signed out and cannot log in until reactivated.`
            : `${user?.name ?? 'This user'} will be able to log in again.`}
        </p>
      </div>
    </Modal>
  );
}
