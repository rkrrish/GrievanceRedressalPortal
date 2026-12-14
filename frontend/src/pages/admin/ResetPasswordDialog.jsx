import { useEffect, useState } from 'react';
import adminApi from '../../api/admin.api';
import { getApiError } from '../../api/axiosClient';
import { PASSWORD_POLICY_MESSAGE, validatePassword } from '../../utils/passwordPolicy';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import InlineAlert from '../../components/ui/InlineAlert';
import Modal from '../../components/ui/Modal';
import styles from './AdminDialogs.module.css';

/**
 * Reset-password dialog (FE-09, D-17): sets a temporary password, forces a
 * change at next login and invalidates outstanding tokens. The password is
 * never shown back by the app.
 */
export default function ResetPasswordDialog({
  open = false,
  user = null,
  onClose = () => {},
  onDone = () => {},
}) {
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [fieldError, setFieldError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTemporaryPassword('');
    setFieldError(null);
    setFormError(null);
    setSaving(false);
  }, [open, user]);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);

    const policyError = validatePassword(temporaryPassword);
    setFieldError(policyError);
    if (policyError) return;

    setSaving(true);
    try {
      await adminApi.resetUserPassword(user.id, temporaryPassword);
      onDone(user);
    } catch (error) {
      const apiError = getApiError(error);
      const detail = Array.isArray(apiError.details) ? apiError.details[0] : null;

      if (apiError.code === 'VALIDATION_ERROR' && detail) {
        setFieldError(detail.message);
      } else {
        setFormError(apiError.message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open && Boolean(user)}
      title={`Reset Password${user?.name ? ` — ${user.name}` : ''}`}
      onClose={saving ? null : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="reset-password-form" disabled={saving}>
            {saving ? 'Resetting…' : 'Reset Password'}
          </Button>
        </>
      }
    >
      <form id="reset-password-form" className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError ? (
          <InlineAlert variant="error" title="Could not reset password">
            {formError}
          </InlineAlert>
        ) : null}

        <FormField
          id="reset-temporary-password"
          label="Temporary Password"
          required
          hint={PASSWORD_POLICY_MESSAGE}
          error={fieldError}
        >
          <input
            id="reset-temporary-password"
            name="temporaryPassword"
            type="password"
            autoComplete="new-password"
            value={temporaryPassword}
            onChange={(event) => setTemporaryPassword(event.target.value)}
          />
        </FormField>
      </form>
    </Modal>
  );
}
