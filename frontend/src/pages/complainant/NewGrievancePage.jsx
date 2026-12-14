import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import catalogApi from '../../api/catalog.api';
import ticketsApi from '../../api/tickets.api';
import { getApiError } from '../../api/axiosClient';
import { PRIORITIES, PRIORITY_LABELS } from '../../constants/statuses';
import AccentCard from '../../components/ui/AccentCard';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import InlineAlert from '../../components/ui/InlineAlert';
import FileDropField from '../../components/ticket/FileDropField';
import styles from './NewGrievancePage.module.css';

const SUBJECT_MIN = 10;
const SUBJECT_MAX = 150;
const DESCRIPTION_MIN = 20;
const DESCRIPTION_MAX = 5000;
const RAGGING_COMMITTEE_CODE = 'COMM_RAG';
const FIELD_NAMES = ['categoryId', 'priority', 'subject', 'description'];

function priorityRank(priority) {
  return PRIORITIES.indexOf(priority);
}

/** D-15: anti-ragging categories always stay URGENT. */
function isRaggingCategory(category) {
  return category?.committee?.code === RAGGING_COMMITTEE_CODE;
}

/** Priority preselected when a category is chosen (D-15). */
function priorityForCategory(category) {
  if (!category) return '';
  if (isRaggingCategory(category)) return 'URGENT';
  return category.defaultPriority ?? 'MEDIUM';
}

/** Lowest priority the backend would accept for the category (D-15). */
function minimumPriorityRank(category) {
  const minimum = priorityForCategory(category);
  return minimum ? priorityRank(minimum) : 0;
}

function priorityOptionLabel(priority, category) {
  const label = PRIORITY_LABELS[priority] ?? priority;
  return category?.defaultPriority === priority ? `${label} (Default)` : label;
}

function validateForm({ categoryId, subject, description }) {
  const errors = {};
  const trimmedSubject = subject.trim();
  const trimmedDescription = description.trim();

  if (!categoryId) errors.categoryId = 'Select a category.';

  if (!trimmedSubject) {
    errors.subject = 'Subject is required.';
  } else if (trimmedSubject.length < SUBJECT_MIN) {
    errors.subject = `Subject must be at least ${SUBJECT_MIN} characters.`;
  } else if (trimmedSubject.length > SUBJECT_MAX) {
    errors.subject = `Subject must be at most ${SUBJECT_MAX} characters.`;
  }

  if (!trimmedDescription) {
    errors.description = 'Description is required.';
  } else if (trimmedDescription.length < DESCRIPTION_MIN) {
    errors.description = `Description must be at least ${DESCRIPTION_MIN} characters.`;
  } else if (trimmedDescription.length > DESCRIPTION_MAX) {
    errors.description = `Description must be at most ${DESCRIPTION_MAX} characters.`;
  }

  return errors;
}

/**
 * Submit-a-grievance form (FE-02, Design Reference Guide Page 3): focused
 * single-column card, client validation mirroring spec 03 §3.5, and server
 * `details[]` mapped back onto the matching fields. Attachments are FE-08.
 */
export default function NewGrievancePage() {
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState(null);

  const [categoryId, setCategoryId] = useState('');
  const [priority, setPriority] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState([]);
  const [fileError, setFileError] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedCategory = useMemo(
    () => categories.find((category) => category.id === categoryId) ?? null,
    [categories, categoryId]
  );

  useEffect(() => {
    let cancelled = false;

    catalogApi
      .categories({ limit: 50 })
      .then((items) => {
        if (!cancelled) setCategories(items);
      })
      .catch((error) => {
        if (!cancelled) setCategoriesError(getApiError(error).message);
      })
      .finally(() => {
        if (!cancelled) setCategoriesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function clearErrors(...fields) {
    setErrors((current) => {
      const next = { ...current };
      for (const field of fields) delete next[field];
      return next;
    });
  }

  function handleCategoryChange(event) {
    const nextId = event.target.value;
    const category = categories.find((item) => item.id === nextId) ?? null;

    setCategoryId(nextId);
    setPriority(priorityForCategory(category));
    clearErrors('categoryId', 'priority');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);

    const clientErrors = validateForm({ categoryId, subject, description });
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;

    setSubmitting(true);

    try {
      const ticket = await ticketsApi.create({
        subject: subject.trim(),
        description: description.trim(),
        categoryId,
        ...(priority ? { priority } : {}),
      });

      if (files.length > 0) {
        try {
          await ticketsApi.uploadAttachments(ticket.id, files);
        } catch {
          navigate(`/tickets/${ticket.id}`, {
            state: {
              flash: {
                variant: 'error',
                message: 'Grievance submitted; attachments failed — retry below',
              },
            },
          });
          return;
        }
      }

      navigate(`/tickets/${ticket.id}`, {
        state: {
          flash: {
            variant: 'success',
            message: `Grievance ${ticket.ticketNumber} submitted successfully.`,
          },
        },
      });
    } catch (error) {
      const apiError = getApiError(error);
      const fieldErrors = {};
      const generalMessages = [];

      for (const detail of apiError.details ?? []) {
        if (FIELD_NAMES.includes(detail?.field)) {
          fieldErrors[detail.field] = detail.message;
        } else if (detail?.message) {
          generalMessages.push(detail.message);
        }
      }

      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        setFormError(generalMessages.join(' ') || null);
      } else {
        setErrors({});
        setFormError(apiError.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className="page-title">Submit a Grievance</h1>
        <p className="page-subtitle">
          Select the appropriate committee category and describe your issue clearly.
        </p>
      </header>

      <AccentCard>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {categoriesError ? (
            <InlineAlert variant="error" title="Could not load categories">
              {categoriesError}
            </InlineAlert>
          ) : null}

          {formError ? (
            <InlineAlert variant="error" title="Grievance not submitted">
              {formError}
            </InlineAlert>
          ) : null}

          <div className={styles.fieldGrid}>
            <FormField
              id="new-ticket-category"
              label="Category"
              required
              error={errors.categoryId}
            >
              <select
                id="new-ticket-category"
                name="categoryId"
                value={categoryId}
                onChange={handleCategoryChange}
                disabled={categoriesLoading}
                aria-invalid={Boolean(errors.categoryId)}
                aria-describedby={errors.categoryId ? 'new-ticket-category-error' : undefined}
              >
                <option value="">
                  {categoriesLoading ? 'Loading categories…' : 'Select a category'}
                </option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="new-ticket-priority" label="Priority" error={errors.priority}>
              <select
                id="new-ticket-priority"
                name="priority"
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
                disabled={!selectedCategory}
                aria-invalid={Boolean(errors.priority)}
                aria-describedby={errors.priority ? 'new-ticket-priority-error' : undefined}
              >
                {!selectedCategory ? <option value="">Select a category first</option> : null}
                {PRIORITIES.map((option) => (
                  <option
                    key={option}
                    value={option}
                    disabled={priorityRank(option) < minimumPriorityRank(selectedCategory)}
                  >
                    {priorityOptionLabel(option, selectedCategory)}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField id="new-ticket-subject" label="Subject" required error={errors.subject}>
            <input
              id="new-ticket-subject"
              name="subject"
              type="text"
              maxLength={SUBJECT_MAX}
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              aria-invalid={Boolean(errors.subject)}
              aria-describedby={errors.subject ? 'new-ticket-subject-error' : undefined}
            />
            <span className={styles.counter}>
              {subject.length}/{SUBJECT_MAX}
            </span>
          </FormField>

          <FormField
            id="new-ticket-description"
            label="Description"
            required
            error={errors.description}
          >
            <textarea
              id="new-ticket-description"
              name="description"
              maxLength={DESCRIPTION_MAX}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={
                errors.description ? 'new-ticket-description-error' : undefined
              }
            />
            <span className={styles.counter}>
              {description.length}/{DESCRIPTION_MAX}
            </span>
          </FormField>

          <FileDropField
            id="new-ticket-attachments"
            files={files}
            onChange={setFiles}
            error={fileError}
            onValidationError={setFileError}
            disabled={submitting}
          />

          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => navigate('/dashboard')} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || categoriesLoading || Boolean(categoriesError)}>
              {submitting ? 'Submitting…' : 'Submit Grievance'}
            </Button>
          </div>
        </form>
      </AccentCard>
    </div>
  );
}
