import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getApiError } from '../../api/axiosClient';
import { roleHome } from '../../utils/roleHome';
import { validateChangePasswordForm } from '../../utils/passwordPolicy';
import AccentCard from '../../components/ui/AccentCard';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import InlineAlert from '../../components/ui/InlineAlert';
import styles from './ChangePasswordPage.module.css';

const EMPTY_VALUES = { currentPassword: '', newPassword: '', confirmPassword: '' };

export default function ChangePasswordPage() {
  const { user, mustChangePassword, changePassword } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
    setFormError(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);

    const errors = validateChangePasswordForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const updated = await changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      navigate(roleHome(updated.role), { replace: true });
    } catch (error) {
      const apiError = getApiError(error);

      if (apiError.code === 'AUTH_CURRENT_PASSWORD_INCORRECT') {
        setFieldErrors({ currentPassword: 'Current password is incorrect.' });
        setFormError('Please check your current password and try again.');
      } else if (apiError.code === 'VALIDATION_ERROR' && Array.isArray(apiError.details)) {
        const mapped = {};
        for (const detail of apiError.details) {
          if (detail?.field) mapped[detail.field] = detail.message;
        }
        setFieldErrors(mapped);
        setFormError(apiError.message);
      } else {
        setFormError(apiError.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className="page-title">Update Password</h1>
        <p className="page-subtitle">Choose a new password for your account.</p>
      </header>

      <AccentCard className={styles.card}>
        {mustChangePassword ? (
          <div className={styles.notice}>
            <InlineAlert variant="info" title="Password change required">
              Your administrator requires a password change before you continue.
            </InlineAlert>
          </div>
        ) : null}

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <FormField
            id="change-current-password"
            label="Current Password"
            required
            error={fieldErrors.currentPassword}
          >
            <input
              id="change-current-password"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              value={values.currentPassword}
              onChange={handleChange}
              required
            />
          </FormField>

          <FormField
            id="change-new-password"
            label="New Password"
            required
            hint="8–64 characters with upper and lower case, a number and a special character."
            error={fieldErrors.newPassword}
          >
            <input
              id="change-new-password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              value={values.newPassword}
              onChange={handleChange}
              required
            />
          </FormField>

          <FormField
            id="change-confirm-password"
            label="Confirm Password"
            required
            error={fieldErrors.confirmPassword}
          >
            <input
              id="change-confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={values.confirmPassword}
              onChange={handleChange}
              required
            />
          </FormField>

          {formError ? (
            <InlineAlert variant="error" title="Password not changed">
              {formError}
            </InlineAlert>
          ) : null}

          <Button type="submit" className={styles.submit} disabled={submitting}>
            {submitting ? 'Updating…' : 'Update Password'}
          </Button>
        </form>
      </AccentCard>
    </div>
  );
}
