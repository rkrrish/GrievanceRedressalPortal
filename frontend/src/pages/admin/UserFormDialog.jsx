import { useEffect, useState } from 'react';
import adminApi from '../../api/admin.api';
import { getApiError } from '../../api/axiosClient';
import { COMMITTEE_ROLES, ROLES } from '../../constants/roles';
import { PASSWORD_POLICY_MESSAGE, validatePassword } from '../../utils/passwordPolicy';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import InlineAlert from '../../components/ui/InlineAlert';
import Modal from '../../components/ui/Modal';
import styles from './AdminDialogs.module.css';

const ROLE_OPTIONS = Object.values(ROLES);

/** Server-side field names that belong to a differently named form control. */
const FIELD_ALIASES = { password: 'temporaryPassword' };

const EMPTY_FORM = {
  name: '',
  email: '',
  temporaryPassword: '',
  role: ROLES.STUDENT,
  designation: '',
  department: '',
  institutionalId: '',
  phone: '',
  committeeIds: [],
};

function formFromUser(user) {
  return {
    ...EMPTY_FORM,
    name: user?.name ?? '',
    email: user?.email ?? '',
    role: user?.role ?? ROLES.STUDENT,
    designation: user?.designation ?? '',
    department: user?.department ?? '',
    institutionalId: user?.institutionalId ?? '',
    phone: user?.phone ?? '',
    committeeIds: (user?.committeeIds ?? []).map(String),
  };
}

/**
 * Create / edit user dialog (FE-09, D-17).
 *
 * UI mirrors the binding rules: email is immutable on edit, committee selection
 * is required for committee roles and cleared/disabled for every other role.
 */
export default function UserFormDialog({
  open = false,
  mode = 'create',
  user = null,
  committees = [],
  onClose = () => {},
  onSaved = () => {},
}) {
  const isEdit = mode === 'edit';
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(isEdit ? formFromUser(user) : { ...EMPTY_FORM });
    setFieldErrors({});
    setFormError(null);
    setSaving(false);
  }, [open, isEdit, user]);

  const isCommitteeRole = COMMITTEE_ROLES.includes(form.role);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function handleRoleChange(event) {
    const nextRole = event.target.value;
    setForm((current) => ({
      ...current,
      role: nextRole,
      // D-17: committee roles own the list; every other role must send [].
      committeeIds: COMMITTEE_ROLES.includes(nextRole) ? current.committeeIds : [],
    }));
  }

  function toggleCommittee(committeeId) {
    setForm((current) => ({
      ...current,
      committeeIds: current.committeeIds.includes(committeeId)
        ? current.committeeIds.filter((id) => id !== committeeId)
        : [...current.committeeIds, committeeId],
    }));
  }

  function validate() {
    const errors = {};

    if (!form.name.trim()) errors.name = 'Name is required.';
    if (!form.designation.trim()) errors.designation = 'Designation is required.';

    if (!isEdit) {
      if (!form.email.trim()) {
        errors.email = 'Email is required.';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        errors.email = 'Enter a valid email address.';
      }

      const passwordError = validatePassword(form.temporaryPassword);
      if (passwordError) errors.temporaryPassword = passwordError;
    }

    if (isCommitteeRole && form.committeeIds.length === 0) {
      errors.committeeIds = 'Select at least one committee for this role.';
    }

    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const payload = {
      name: form.name.trim(),
      role: form.role,
      designation: form.designation.trim(),
      department: form.department.trim() || null,
      institutionalId: form.institutionalId.trim() || null,
      phone: form.phone.trim() || null,
      committeeIds: isCommitteeRole ? form.committeeIds : [],
    };

    setSaving(true);
    try {
      const saved = isEdit
        ? await adminApi.updateUser(user.id, payload)
        : await adminApi.createUser({
            ...payload,
            email: form.email.trim(),
            temporaryPassword: form.temporaryPassword,
          });
      onSaved(saved, mode);
    } catch (error) {
      const apiError = getApiError(error);

      if (apiError.code === 'DUPLICATE_EMAIL') {
        setFieldErrors({ email: 'A user with this email already exists.' });
      } else if (apiError.code === 'VALIDATION_ERROR' && Array.isArray(apiError.details)) {
        const mapped = {};
        let unmapped = null;
        for (const detail of apiError.details) {
          const field = FIELD_ALIASES[detail.field] ?? detail.field;
          if (field) mapped[field] = detail.message;
          else unmapped = detail.message;
        }
        setFieldErrors(mapped);
        if (unmapped) setFormError(unmapped);
      } else {
        setFormError(apiError.message);
      }
    } finally {
      setSaving(false);
    }
  }

  const title = isEdit ? `Edit User${user?.name ? ` — ${user.name}` : ''}` : 'Create User';

  return (
    <Modal
      open={open}
      title={title}
      onClose={saving ? null : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create User'}
          </Button>
        </>
      }
    >
      <form id="user-form" className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError ? (
          <InlineAlert variant="error" title="Could not save user">
            {formError}
          </InlineAlert>
        ) : null}

        <div className={styles.grid}>
          <FormField id="user-name" label="Name" required error={fieldErrors.name}>
            <input
              id="user-name"
              name="name"
              type="text"
              autoComplete="off"
              value={form.name}
              onChange={(event) => updateField('name', event.target.value)}
            />
          </FormField>

          <FormField
            id="user-email"
            label="Email"
            required={!isEdit}
            error={fieldErrors.email}
            hint={isEdit ? 'Email cannot be changed after the account is created.' : null}
          >
            <input
              id="user-email"
              name="email"
              type="email"
              autoComplete="off"
              readOnly={isEdit}
              value={form.email}
              onChange={(event) => updateField('email', event.target.value)}
            />
          </FormField>

          <FormField id="user-role" label="Role" required>
            <select id="user-role" name="role" value={form.role} onChange={handleRoleChange}>
              {ROLE_OPTIONS.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            id="user-designation"
            label="Designation"
            required
            error={fieldErrors.designation}
          >
            <input
              id="user-designation"
              name="designation"
              type="text"
              autoComplete="off"
              value={form.designation}
              onChange={(event) => updateField('designation', event.target.value)}
            />
          </FormField>

          <FormField id="user-department" label="Department">
            <input
              id="user-department"
              name="department"
              type="text"
              autoComplete="off"
              value={form.department}
              onChange={(event) => updateField('department', event.target.value)}
            />
          </FormField>

          <FormField id="user-institutional-id" label="Institutional ID">
            <input
              id="user-institutional-id"
              name="institutionalId"
              type="text"
              autoComplete="off"
              value={form.institutionalId}
              onChange={(event) => updateField('institutionalId', event.target.value)}
            />
          </FormField>

          <FormField id="user-phone" label="Phone">
            <input
              id="user-phone"
              name="phone"
              type="tel"
              autoComplete="off"
              value={form.phone}
              onChange={(event) => updateField('phone', event.target.value)}
            />
          </FormField>

          {!isEdit ? (
            <FormField
              id="user-temporary-password"
              label="Temporary Password"
              required
              hint={PASSWORD_POLICY_MESSAGE}
              error={fieldErrors.temporaryPassword}
            >
              <input
                id="user-temporary-password"
                name="temporaryPassword"
                type="password"
                autoComplete="new-password"
                value={form.temporaryPassword}
                onChange={(event) => updateField('temporaryPassword', event.target.value)}
              />
            </FormField>
          ) : null}
        </div>

        <fieldset className={styles.fieldset} disabled={!isCommitteeRole}>
          <legend className={styles.legend}>Committees</legend>
          <p className={styles.hint}>
            Required for committee roles. Other roles are not assigned to a committee.
          </p>
          <div className={styles.checkboxList}>
            {committees.length === 0 ? (
              <p className={styles.hint}>No committees available.</p>
            ) : (
              committees.map((committee) => (
                <label key={committee.id} className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    name="committeeIds"
                    value={committee.id}
                    checked={form.committeeIds.includes(committee.id)}
                    onChange={() => toggleCommittee(committee.id)}
                  />
                  {committee.name}
                </label>
              ))
            )}
          </div>
          {fieldErrors.committeeIds ? (
            <p className={styles.fieldError} role="alert">
              {fieldErrors.committeeIds}
            </p>
          ) : null}
        </fieldset>
      </form>
    </Modal>
  );
}
