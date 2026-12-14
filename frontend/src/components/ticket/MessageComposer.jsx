import { useEffect, useState } from 'react';
import { getApiError } from '../../api/axiosClient';
import ticketsApi from '../../api/tickets.api';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import InlineAlert from '../ui/InlineAlert';
import styles from './ticket.module.css';

const MAX_BODY_LENGTH = 4000;

/**
 * Role-adaptive message composer (FE-05, Design Reference Guide Page 5).
 *
 * Visibility of controls is driven solely by `ticket.actions` (Addendum D-11):
 * - Hidden entirely when neither `canPostPublicReply` nor `canPostInternalNote`.
 * - Public Reply / Internal Note radio shown only when `canPostInternalNote`.
 * - `409 TICKET_CLOSED` replaces the composer with a read-only notice.
 *
 * @param {{ ticket: object, onPosted?: Function }} props
 */
export default function MessageComposer({ ticket, onPosted = null }) {
  const actions = ticket?.actions ?? {};
  const canPublic = Boolean(actions.canPostPublicReply);
  const canInternal = Boolean(actions.canPostInternalNote);
  const defaultInternal = !canPublic && canInternal;

  const [body, setBody] = useState('');
  const [isInternal, setIsInternal] = useState(defaultInternal);
  const [submitting, setSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [closedNotice, setClosedNotice] = useState(false);

  useEffect(() => {
    setClosedNotice(false);
    setFieldError(null);
    setFormError(null);
  }, [ticket?.id]);

  useEffect(() => {
    if (!canInternal) {
      setIsInternal(false);
    } else if (!canPublic) {
      setIsInternal(true);
    }
  }, [canPublic, canInternal]);

  if (closedNotice) {
    return (
      <InlineAlert variant="info" title="Conversation closed">
        This grievance is closed. New messages cannot be posted.
      </InlineAlert>
    );
  }

  if (!canPublic && !canInternal) {
    return null;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const trimmed = body.trim();
    if (!trimmed) {
      setFieldError('Message body is required.');
      setFormError(null);
      return;
    }
    if (trimmed.length > MAX_BODY_LENGTH) {
      setFieldError(`Message body must be at most ${MAX_BODY_LENGTH} characters.`);
      setFormError(null);
      return;
    }

    setFieldError(null);
    setFormError(null);
    setSubmitting(true);

    try {
      const result = await ticketsApi.postMessage(ticket.id, {
        body: trimmed,
        isInternal: canInternal ? isInternal : false,
      });
      setBody('');
      setIsInternal(defaultInternal);
      await onPosted?.(result);
    } catch (error) {
      const apiError = getApiError(error);
      if (apiError.code === 'TICKET_CLOSED') {
        setClosedNotice(true);
        return;
      }

      const bodyDetail = (apiError.details ?? []).find((detail) => detail?.field === 'body');
      if (bodyDetail?.message) {
        setFieldError(bodyDetail.message);
      } else {
        setFormError(apiError.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className={styles.composer} onSubmit={handleSubmit} noValidate>
      {formError ? (
        <InlineAlert variant="error" title="Could not post message">
          {formError}
        </InlineAlert>
      ) : null}

      <FormField
        id="message-body"
        label="Add Message"
        hint={`${body.length} / ${MAX_BODY_LENGTH} characters`}
        error={fieldError}
        required
      >
        <textarea
          id="message-body"
          className={styles.composerTextarea}
          rows={4}
          value={body}
          onChange={(event) => {
            setBody(event.target.value);
            if (fieldError) setFieldError(null);
          }}
          placeholder="Write response or note..."
          disabled={submitting}
          aria-invalid={fieldError ? 'true' : undefined}
        />
      </FormField>

      {canInternal ? (
        <fieldset className={styles.visibilityGroup} disabled={submitting}>
          <legend className={styles.visibilityLegend}>Message visibility</legend>
          <div className={styles.radioRow}>
            <label className={styles.radioLabel}>
              <input
                type="radio"
                name="message-visibility"
                value="public"
                checked={!isInternal}
                disabled={!canPublic}
                onChange={() => setIsInternal(false)}
              />
              <span>Public Reply</span>
            </label>
            <label className={styles.radioLabel}>
              <input
                type="radio"
                name="message-visibility"
                value="internal"
                checked={isInternal}
                onChange={() => setIsInternal(true)}
              />
              <span>Internal Note</span>
            </label>
          </div>
        </fieldset>
      ) : null}

      <div className={styles.composerActions}>
        <Button variant="primary" type="submit" disabled={submitting}>
          {submitting ? 'Posting…' : 'Post Message'}
        </Button>
      </div>
    </form>
  );
}
