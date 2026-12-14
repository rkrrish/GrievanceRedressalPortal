import { useEffect, useState } from 'react';
import adminApi from '../../../api/admin.api';
import { getApiError } from '../../../api/axiosClient';
import { PRIORITIES, PRIORITY_LABELS } from '../../../constants/statuses';
import Button from '../../../components/ui/Button';
import FormField from '../../../components/ui/FormField';
import InlineAlert from '../../../components/ui/InlineAlert';
import Modal from '../../../components/ui/Modal';
import styles from './CategoriesPanel.module.css';

const EMPTY_FORM = {
  name: '',
  committeeId: '',
  defaultPriority: 'MEDIUM',
  description: '',
};

function formFromCategory(category) {
  return {
    name: category?.name ?? '',
    committeeId: category?.committeeId ?? '',
    defaultPriority: category?.defaultPriority ?? 'MEDIUM',
    description: category?.description ?? '',
  };
}

/**
 * Create / edit category dialog (FE-10, D.1 `Category`, D-12).
 *
 * The committee mapping is chosen once at creation: BE-05's PATCH /categories
 * accepts only name, description, defaultPriority and isActive, so the
 * committee select is locked when editing. Committees themselves are
 * seed-managed in the prototype (Addendum D-12) and are never created here.
 */
export default function CategoryFormDialog({
  open = false,
  mode = 'create',
  category = null,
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
    setForm(isEdit ? formFromCategory(category) : { ...EMPTY_FORM });
    setFieldErrors({});
    setFormError(null);
    setSaving(false);
  }, [open, isEdit, category]);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function validate() {
    const errors = {};

    if (!form.name.trim()) errors.name = 'Name is required.';
    if (!isEdit && !form.committeeId) errors.committeeId = 'Select the governing committee.';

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
      defaultPriority: form.defaultPriority,
      description: form.description.trim() || null,
    };

    setSaving(true);
    try {
      const saved = isEdit
        ? await adminApi.updateCategory(category.id, payload)
        : await adminApi.createCategory({ ...payload, committeeId: form.committeeId });
      onSaved(saved, mode);
    } catch (error) {
      const apiError = getApiError(error);

      if (apiError.code === 'CATEGORY_DUPLICATE') {
        setFieldErrors({ name: 'A category with this name already exists.' });
      } else if (apiError.code === 'VALIDATION_ERROR' && Array.isArray(apiError.details)) {
        const mapped = {};
        let unmapped = null;
        for (const detail of apiError.details) {
          if (detail.field) mapped[detail.field] = detail.message;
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

  const title = isEdit ? `Edit Category${category?.name ? ` — ${category.name}` : ''}` : 'Create Category';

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
          <Button type="submit" form="category-form" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Category'}
          </Button>
        </>
      }
    >
      <form id="category-form" className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError ? (
          <InlineAlert variant="error" title="Could not save category">
            {formError}
          </InlineAlert>
        ) : null}

        <div className={styles.grid}>
          <FormField id="category-name" label="Name" required error={fieldErrors.name}>
            <input
              id="category-name"
              name="name"
              type="text"
              autoComplete="off"
              maxLength={100}
              value={form.name}
              onChange={(event) => updateField('name', event.target.value)}
            />
          </FormField>

          <FormField
            id="category-committee"
            label="Committee"
            required={!isEdit}
            error={fieldErrors.committeeId}
            hint={isEdit ? 'The committee cannot be changed after creation.' : null}
          >
            <select
              id="category-committee"
              name="committeeId"
              disabled={isEdit}
              value={form.committeeId}
              onChange={(event) => updateField('committeeId', event.target.value)}
            >
              <option value="" disabled>
                Select a committee…
              </option>
              {committees.map((committee) => (
                <option key={committee.id} value={committee.id}>
                  {committee.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="category-priority" label="Default Priority">
            <select
              id="category-priority"
              name="defaultPriority"
              value={form.defaultPriority}
              onChange={(event) => updateField('defaultPriority', event.target.value)}
            >
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABELS[priority] ?? priority}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            id="category-description"
            label="Description"
            hint="Optional. Shown to complainants when they pick a category."
            error={fieldErrors.description}
            className={styles.fullWidth}
          >
            <textarea
              id="category-description"
              name="description"
              rows={3}
              maxLength={500}
              value={form.description}
              onChange={(event) => updateField('description', event.target.value)}
            />
          </FormField>
        </div>
      </form>
    </Modal>
  );
}
