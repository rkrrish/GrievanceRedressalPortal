import { useCallback, useEffect, useRef, useState } from 'react';
import { getApiError } from '../../api/axiosClient';
import ticketsApi from '../../api/tickets.api';
import { ROLE_LABELS } from '../../constants/roles';
import { formatDate } from '../../utils/formatDate';
import AccentCard from '../ui/AccentCard';
import Button from '../ui/Button';
import CalloutBox from '../ui/CalloutBox';
import InlineAlert from '../ui/InlineAlert';
import Spinner from '../ui/Spinner';
import MessageComposer from './MessageComposer';
import styles from './ticket.module.css';

const MESSAGES_PAGE_SIZE = 20;

function sortAscending(items) {
  return [...items].sort(
    (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
  );
}

function mergeMessages(existing, incoming) {
  const byId = new Map();
  for (const item of incoming) {
    if (item?.id) byId.set(item.id, item);
  }
  for (const item of existing) {
    if (item?.id && !byId.has(item.id)) byId.set(item.id, item);
  }
  return sortAscending(byId.values());
}

function MessageHeader({ message }) {
  const sender = message.sender ?? {};
  const roleLabel = ROLE_LABELS[sender.role] ?? sender.role ?? '';
  const timeLabel = formatDate(message.createdAt);

  return (
    <div className={styles.messageHeader}>
      <span className={styles.messageAuthor}>{sender.name || 'Unknown'}</span>
      {sender.designation ? <span className={styles.messageMeta}>{sender.designation}</span> : null}
      {roleLabel ? <span className={styles.messageMeta}>{roleLabel}</span> : null}
      {message.isComplainant ? <span className={styles.complainantMarker}>Complainant</span> : null}
      {timeLabel ? (
        <time className={styles.messageTime} dateTime={message.createdAt}>
          {timeLabel}
        </time>
      ) : null}
    </div>
  );
}

/**
 * Ticket conversation thread + role-adaptive composer (FE-05, Design Reference
 * Guide Page 5).
 *
 * Loads messages ascending, supports "Load earlier" pagination when multiple
 * pages exist, renders internal notes in `CalloutBox`, marks complainant
 * replies via `isComplainant`, and triggers `reload()` when posting auto-resumes
 * the ticket (Addendum D-14.5).
 *
 * @param {{ ticket: object, reload?: Function }} props
 */
export default function ConversationThread({ ticket, reload = null }) {
  const ticketId = ticket?.id;
  const [messages, setMessages] = useState([]);
  const [earliestPage, setEarliestPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [error, setError] = useState(null);
  const requestRef = useRef(0);

  const fetchThread = useCallback(async () => {
    if (!ticketId) return;
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setError(null);

    try {
      const firstResult = await ticketsApi.messages(ticketId, {
        page: 1,
        limit: MESSAGES_PAGE_SIZE,
      });
      if (requestRef.current !== requestId) return;

      const firstItems = firstResult?.items ?? [];
      const firstMeta = firstResult?.meta ?? null;
      const totalPages = firstMeta?.totalPages ?? 1;

      if (totalPages > 1) {
        const lastResult = await ticketsApi.messages(ticketId, {
          page: totalPages,
          limit: MESSAGES_PAGE_SIZE,
        });
        if (requestRef.current !== requestId) return;

        setMessages(sortAscending(lastResult?.items ?? firstItems));
        setEarliestPage(lastResult?.meta?.page ?? totalPages);
      } else {
        setMessages(sortAscending(firstItems));
        setEarliestPage(1);
      }
    } catch (err) {
      if (requestRef.current !== requestId) return;
      setError(getApiError(err));
    } finally {
      if (requestRef.current === requestId) {
        setLoading(false);
      }
    }
  }, [ticketId]);

  useEffect(() => {
    setMessages([]);
    setEarliestPage(1);
    fetchThread();
  }, [fetchThread]);

  async function handleLoadEarlier() {
    if (earliestPage <= 1 || loadingEarlier || !ticketId) return;
    const targetPage = earliestPage - 1;
    setLoadingEarlier(true);

    try {
      const result = await ticketsApi.messages(ticketId, {
        page: targetPage,
        limit: MESSAGES_PAGE_SIZE,
      });
      const olderItems = result?.items ?? [];
      setMessages((current) => mergeMessages(current, olderItems));
      setEarliestPage(result?.meta?.page ?? targetPage);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoadingEarlier(false);
    }
  }

  async function handlePosted(postResult) {
    await fetchThread();
    if (postResult?.ticketStatus && postResult.ticketStatus !== ticket?.status) {
      reload?.();
    }
  }

  return (
    <AccentCard title="Communication & Internal Notes">
      <div className={styles.conversation}>
        {loading && messages.length === 0 ? (
          <div className={styles.conversationState}>
            <Spinner label="Loading conversation…" />
          </div>
        ) : null}

        {error ? (
          <div className={styles.conversationError}>
            <InlineAlert variant="error" title="Could not load messages">
              {error.message}
            </InlineAlert>
            <div>
              <Button variant="secondary" onClick={fetchThread}>
                Try Again
              </Button>
            </div>
          </div>
        ) : null}

        {earliestPage > 1 ? (
          <div className={styles.loadEarlier}>
            <Button variant="secondary" onClick={handleLoadEarlier} disabled={loadingEarlier}>
              {loadingEarlier ? 'Loading…' : 'Load earlier'}
            </Button>
          </div>
        ) : null}

        {!loading && !error && messages.length === 0 ? (
          <p className={styles.emptyText}>No messages yet.</p>
        ) : null}

        {messages.length > 0 ? (
          <ol className={styles.messageList} aria-label="Conversation messages">
            {messages.map((message) => (
              <li key={message.id} className={styles.messageItem}>
                {message.isInternal ? (
                  <CalloutBox title="Internal Note — Committee Only">
                    <MessageHeader message={message} />
                    <p className={styles.messageBody}>{message.body}</p>
                  </CalloutBox>
                ) : (
                  <article className={styles.publicMessage}>
                    <MessageHeader message={message} />
                    <p className={styles.messageBody}>{message.body}</p>
                  </article>
                )}
              </li>
            ))}
          </ol>
        ) : null}

        <MessageComposer ticket={ticket} onPosted={handlePosted} />
      </div>
    </AccentCard>
  );
}
