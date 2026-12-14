import { useEffect, useRef, useState } from 'react';
import { getApiError } from '../../../api/axiosClient';
import catalogApi from '../../../api/catalog.api';
import ticketsApi from '../../../api/tickets.api';
import Button from '../../ui/Button';
import FormField from '../../ui/FormField';
import InlineAlert from '../../ui/InlineAlert';
import styles from './committee.module.css';

const REFRESH_ERROR_CODES = new Set([
  'TICKET_INVALID_TRANSITION',
  'ASSIGNEE_INVALID',
  'RBAC_FORBIDDEN',
]);

/**
 * Lazy-loaded committee member assignment control (FE-07).
 * Displays member name + designation only (no emails).
 *
 * @param {{ticket: object, onAssigned: () => void}} props
 */
export default function AssignControl({ ticket, onAssigned }) {
  const committeeId = ticket.committee?.id;
  const [members, setMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [membersError, setMembersError] = useState(null);
  const [assignedToId, setAssignedToId] = useState(ticket.assignee?.id ?? '');
  const [note, setNote] = useState('');
  const [fieldError, setFieldError] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    setAssignedToId(ticket.assignee?.id ?? '');
  }, [ticket.assignee?.id]);

  useEffect(() => {
    if (!committeeId) return undefined;
    let active = true;
    setLoadingMembers(true);
    setMembersError(null);

    catalogApi
      .committeeMembers(committeeId)
      .then((list) => {
        if (!active) return;
        setMembers(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        if (!active) return;
        setMembersError(getApiError(err).message);
      })
      .finally(() => {
        if (active) setLoadingMembers(false);
      });

    return () => {
      active = false;
    };
  }, [committeeId]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlightRef.current) return;

    if (!assignedToId) {
      setFieldError('Please select a committee member.');
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setFieldError(null);
    setApiError(null);

    try {
      const trimmedNote = note.trim();
      const payload = trimmedNote ? { assignedToId, note: trimmedNote } : { assignedToId };
      await ticketsApi.assign(ticket.id, payload);
      setNote('');
      onAssigned();
    } catch (err) {
      const parsed = getApiError(err);
      const detail = parsed.details?.find((d) => d.field === 'assignedToId');
      if (detail) {
        setFieldError(detail.message);
      } else {
        setApiError(parsed.message);
      }
      if (REFRESH_ERROR_CODES.has(parsed.code)) {
        onAssigned();
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <form className={styles.section} onSubmit={handleSubmit} noValidate>
      {membersError ? <InlineAlert variant="error">{membersError}</InlineAlert> : null}
      {apiError ? <InlineAlert variant="error">{apiError}</InlineAlert> : null}

      <FormField id="assign-member" label="Assign To" error={fieldError}>
        <select
          id="assign-member"
          className={styles.select}
          value={assignedToId}
          disabled={loadingMembers || submitting}
          onChange={(e) => {
            setAssignedToId(e.target.value);
            if (fieldError) setFieldError(null);
          }}
        >
          <option value="">
            {loadingMembers ? 'Loading committee members…' : 'Select a member…'}
          </option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.designation ? `${m.name} (${m.designation})` : m.name}
            </option>
          ))}
        </select>
      </FormField>

      <FormField id="assign-note" label="Assignment Note (optional)">
        <input
          id="assign-note"
          type="text"
          className={styles.input}
          value={note}
          maxLength={500}
          disabled={submitting}
          placeholder="Optional handover note…"
          onChange={(e) => setNote(e.target.value)}
        />
      </FormField>

      <div>
        <Button type="submit" variant="secondary" disabled={loadingMembers || submitting}>
          {submitting ? 'Assigning…' : 'Assign'}
        </Button>
      </div>
    </form>
  );
}
