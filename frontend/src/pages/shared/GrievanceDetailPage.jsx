import { Link, useLocation, useParams } from 'react-router-dom';
import AccentCard from '../../components/ui/AccentCard';
import Button from '../../components/ui/Button';
import InlineAlert from '../../components/ui/InlineAlert';
import ActivityTimeline from '../../components/ticket/ActivityTimeline';
import CaseDetailsCard from '../../components/ticket/CaseDetailsCard';
import CaseHeader from '../../components/ticket/CaseHeader';
import CaseMetaPanel from '../../components/ticket/CaseMetaPanel';
import ConversationThread from '../../components/ticket/ConversationThread';
import AttachmentList from '../../components/ticket/AttachmentList';
import AttachmentUploader from '../../components/ticket/AttachmentUploader';
import ComplainantActions from '../../components/ticket/complainant/ComplainantActions';
import CommitteeActions from '../../components/ticket/committee/CommitteeActions';
import { COMMITTEE_ROLES, COMPLAINANT_ROLES, ROLES } from '../../constants/roles';
import { useAuth } from '../../context/AuthContext';
import useTicket from '../../hooks/useTicket';
import { roleHome } from '../../utils/roleHome';
import styles from './GrievanceDetailPage.module.css';

/**
 * Grievance detail workspace (FE-04, Design Reference Guide Page 5).
 *
 * 65/35 split: details + conversation on the left, metadata + actions +
 * activity timeline on the right. Collapses to one column below 900px.
 *
 * Three extension slots are empty containers with stable props so later
 * tickets fill them without editing the layout:
 *   <ConversationSlot ticket reload />  left-bottom                 (FE-05)
 *   <ActionPanelSlot ticket reload />   right, below metadata       (FE-06 / FE-07)
 *   <AttachmentsSlot ticket reload />   inside the details card     (FE-08)
 */
function ConversationSlot({ ticket, reload }) {
  return (
    <div className={styles.slot} data-slot="conversation">
      <ConversationThread ticket={ticket} reload={reload} />
    </div>
  );
}

function ActionPanelSlot({ ticket, reload }) {
  const { role } = useAuth();
  return (
    <div className={styles.slot} data-slot="actions">
      {COMPLAINANT_ROLES.includes(role) ? (
        <ComplainantActions ticket={ticket} reload={reload} />
      ) : null}
      {COMMITTEE_ROLES.includes(role) ? (
        <CommitteeActions ticket={ticket} reload={reload} />
      ) : null}
    </div>
  );
}

function AttachmentsSlot({ ticket, reload }) {
  return (
    <div className={styles.slot} data-slot="attachments">
      <AttachmentList attachments={ticket.attachments ?? []} />
      {ticket.actions?.canUploadAttachment ? (
        <AttachmentUploader ticket={ticket} onUploaded={reload} />
      ) : null}
    </div>
  );
}

function DetailSkeleton({ backTo }) {
  return (
    <div className={styles.skeleton} role="status" aria-label="Loading grievance" aria-busy="true">
      <Link className={styles.backLink} to={backTo}>
        &lt; Back to List
      </Link>
      <div className={styles.skeletonLayout} aria-hidden="true">
        <div className={styles.skeletonColumn}>
          <span className={styles.skeletonBar} />
          <span className={styles.skeletonCard} />
          <span className={styles.skeletonCard} />
        </div>
        <div className={styles.skeletonColumn}>
          <span className={styles.skeletonCard} />
          <span className={styles.skeletonCard} />
        </div>
      </div>
    </div>
  );
}

function ErrorState({ error, role, backTo, onRetry }) {
  const unavailableForRole = role === ROLES.ADMIN && error.status === 403;

  let title = 'Could not load this grievance';
  let message = error.message;

  if (unavailableForRole) {
    title = 'Not available for your role';
    message =
      'Administrators manage accounts, categories and audit logs. Grievance content is not available to administrators.';
  } else if (error.status === 403) {
    title = 'You do not have access to this grievance';
    message = error.message || 'This grievance belongs to another committee scope.';
  } else if (error.status === 404) {
    title = 'Grievance not found';
    message = 'The grievance you are looking for does not exist or was removed.';
  }

  return (
    <AccentCard title={title}>
      <p className={styles.stateText}>{message}</p>
      <div className={styles.stateActions}>
        <Link className={styles.backLink} to={backTo}>
          &lt; Back to List
        </Link>
        {unavailableForRole ? null : (
          <Button variant="secondary" onClick={onRetry}>
            Try Again
          </Button>
        )}
      </div>
    </AccentCard>
  );
}

export default function GrievanceDetailPage() {
  const { ticketId } = useParams();
  const { role } = useAuth();
  const location = useLocation();
  const {
    ticket,
    history,
    historyMeta,
    loading,
    error,
    historyError,
    reload,
    loadMoreHistory,
    loadingMoreHistory,
  } = useTicket(ticketId);

  const backTo = roleHome(role);
  const flash = location.state?.flash;

  return (
    <div className={styles.page}>
      {flash?.message ? (
        <InlineAlert variant={flash.variant ?? 'info'}>{flash.message}</InlineAlert>
      ) : null}

      {!ticket && loading ? <DetailSkeleton backTo={backTo} /> : null}

      {error && !ticket ? (
        <ErrorState error={error} role={role} backTo={backTo} onRetry={reload} />
      ) : null}

      {error && ticket ? (
        <InlineAlert variant="error" title="Could not refresh this grievance">
          {error.message}
        </InlineAlert>
      ) : null}

      {ticket ? (
        <>
          <CaseHeader ticket={ticket} backTo={backTo} />
          <div className={styles.layout}>
            <div className={styles.mainColumn}>
              <CaseDetailsCard ticket={ticket} role={role}>
                <AttachmentsSlot ticket={ticket} reload={reload} />
              </CaseDetailsCard>
              <ConversationSlot ticket={ticket} reload={reload} />
            </div>
            <aside className={styles.sideColumn} aria-label="Case metadata and activity">
              <CaseMetaPanel ticket={ticket} />
              <ActionPanelSlot ticket={ticket} reload={reload} />
              <ActivityTimeline
                entries={history}
                meta={historyMeta}
                error={historyError}
                onLoadMore={loadMoreHistory}
                loadingMore={loadingMoreHistory}
              />
            </aside>
          </div>
        </>
      ) : null}
    </div>
  );
}
