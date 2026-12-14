import { useEffect, useRef, useState } from 'react';
import { getApiError } from '../../../api/axiosClient';
import ticketsApi from '../../../api/tickets.api';
import { PRIORITIES, PRIORITY_LABELS } from '../../../constants/statuses';
import Button from '../../ui/Button';
import FormField from '../../ui/FormField';
import InlineAlert from '../../ui/InlineAlert';
import styles from './committee.module.css';

/**
 * Committee faculty priority update control (FE-07).
 *
 * @param {{ticket: object, onUpdated: () => void}} props
 */
export default function PriorityControl({ ticket, onUpdated }) {
  const [priority, setPriority] = useState(ticket.priority);
  const [apiError, setApiError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    setPriority(ticket.priority);
  }, [ticket.priority]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlightRef.current || priority === ticket.priority) return;

    inFlightRef.current = true;
    setSubmitting(true);
    setApiError(null);

    try {
      await ticketsApi.setPriority(ticket.id, { priority });
      onUpdated();
    } catch (err) {
      const parsed = getApiError(err);
      setApiError(parsed.message);
      if (parsed.code === 'RBAC_FORBIDDEN' || parsed.code === 'TICKET_CLOSED') {
        onUpdated();
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <form className={styles.section} onSubmit={handleSubmit}>
      {apiError ? <InlineAlert variant="error">{apiError}</InlineAlert> : null}
      <div className={styles.inlineRow}>
        <div className={styles.inlineField}>
          <FormField id="ticket-priority" label="Update Priority">
            <select
              id="ticket-priority"
              className={styles.select}
              value={priority}
              disabled={submitting}
              onChange={(e) => setPriority(e.target.value)}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p] ?? p}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <Button
          type="submit"
          variant="secondary"
          disabled={submitting || priority === ticket.priority}
        >
          {submitting ? 'Updating…' : 'Update Priority'}
        </Button>
      </div>
    </form>
  );
}
