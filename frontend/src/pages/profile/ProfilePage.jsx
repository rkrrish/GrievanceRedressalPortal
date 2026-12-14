import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getApiError } from '../../api/axiosClient';
import { ROLE_LABELS } from '../../constants/roles';
import AccentCard from '../../components/ui/AccentCard';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import InlineAlert from '../../components/ui/InlineAlert';
import styles from './ProfilePage.module.css';

function displayValue(value) {
  return value === null || value === undefined || value === '' ? '—' : value;
}

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [department, setDepartment] = useState(user?.department ?? '');
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const updated = await updateProfile({
        phone: phone.trim() || null,
        department: department.trim() || null,
      });
      setPhone(updated.phone ?? '');
      setDepartment(updated.department ?? '');
      setFeedback({ variant: 'success', message: 'Profile updated.' });
    } catch (error) {
      const apiError = getApiError(error);
      setFeedback({ variant: 'error', message: apiError.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className="page-title">My Profile</h1>
        <p className="page-subtitle">Review your account and update your contact details.</p>
      </header>

      <AccentCard title="Account Details">
        <dl className={styles.readOnlyGrid}>
          <div className={styles.readOnlyItem}>
            <dt>Name</dt>
            <dd>{displayValue(user.name)}</dd>
          </div>
          <div className={styles.readOnlyItem}>
            <dt>Email</dt>
            <dd>{displayValue(user.email)}</dd>
          </div>
          <div className={styles.readOnlyItem}>
            <dt>Role</dt>
            <dd>{ROLE_LABELS[user.role] ?? displayValue(user.role)}</dd>
          </div>
          <div className={styles.readOnlyItem}>
            <dt>Designation</dt>
            <dd>{displayValue(user.designation)}</dd>
          </div>
          <div className={styles.readOnlyItem}>
            <dt>Institutional ID</dt>
            <dd>{displayValue(user.institutionalId)}</dd>
          </div>
        </dl>
      </AccentCard>

      <AccentCard title="Contact Information" className={styles.editCard}>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.fieldGrid}>
            <FormField id="profile-phone" label="Phone">
              <input
                id="profile-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                maxLength={20}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </FormField>

            <FormField id="profile-department" label="Department">
              <input
                id="profile-department"
                name="department"
                type="text"
                maxLength={100}
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
              />
            </FormField>
          </div>

          {feedback ? (
            <InlineAlert variant={feedback.variant} title={feedback.variant === 'success' ? 'Saved' : 'Error'}>
              {feedback.message}
            </InlineAlert>
          ) : null}

          <div className={styles.actions}>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </AccentCard>
    </div>
  );
}
