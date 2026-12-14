import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ticketsApi from '../../api/tickets.api';
import { getApiError } from '../../api/axiosClient';
import usePaginatedQuery from '../../hooks/usePaginatedQuery';
import { formatDate } from '../../utils/formatDate';
import Button from '../../components/ui/Button';
import DataTable from '../../components/ui/DataTable';
import InlineAlert from '../../components/ui/InlineAlert';
import { KpiCardRow } from '../../components/ui/KpiCard';
import PaginationBar from '../../components/ui/PaginationBar';
import SegmentedSwitch from '../../components/ui/SegmentedSwitch';
import Spinner from '../../components/ui/Spinner';
import StatusText from '../../components/ui/StatusText';
import styles from './ComplainantDashboard.module.css';

const PAGE_SIZE = 10;

/** Statuses counted by the "Open / In Review" KPI (ticket FE-02 AC-1). */
const OPEN_STATUSES = ['OPEN', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'];

const SCOPE_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'resolved', label: 'Resolved' },
];

const SUMMARY_PLACEHOLDERS = [
  { key: 'total', label: 'Total Submitted', value: '–' },
  { key: 'open', label: 'Open / In Review', value: '–' },
  { key: 'awaiting', label: 'Awaiting Reply', value: '–' },
  { key: 'resolved', label: 'Resolved', value: '–' },
];

const COLUMNS = [
  { key: 'ticketNumber', header: 'Ticket ID' },
  { key: 'subject', header: 'Subject' },
  {
    key: 'category',
    header: 'Category',
    render: (ticket) => ticket.category?.name ?? '—',
  },
  {
    key: 'status',
    header: 'Status',
    render: (ticket) => <StatusText status={ticket.status} />,
  },
  {
    key: 'updated',
    header: 'Updated',
    render: (ticket) => formatDate(ticket.lastActivityAt ?? ticket.updatedAt) || '—',
  },
  {
    key: 'view',
    header: 'View',
    render: (ticket) => (
      <Link
        className={styles.viewLink}
        to={`/tickets/${ticket.id}`}
        aria-label={`View ${ticket.ticketNumber}`}
      >
        ›
      </Link>
    ),
  },
];

/** Two-digit display count, matching the KPI wireframe ("04"). */
function padCount(value) {
  if (value === null || value === undefined) return '–';
  return String(value).padStart(2, '0');
}

function summaryToCards(summary) {
  const byStatus = summary?.byStatus ?? {};
  const sumStatuses = (statuses) =>
    statuses.reduce((total, status) => total + (byStatus[status] ?? 0), 0);

  return [
    { key: 'total', label: 'Total Submitted', value: padCount(summary?.total) },
    { key: 'open', label: 'Open / In Review', value: padCount(sumStatuses(OPEN_STATUSES)) },
    {
      key: 'awaiting',
      label: 'Awaiting Reply',
      value: padCount(byStatus.WAITING_FOR_INFORMATION),
    },
    {
      key: 'resolved',
      label: 'Resolved',
      value: padCount(sumStatuses(['RESOLVED', 'CLOSED'])),
    },
  ];
}

/**
 * Complainant dashboard (FE-02, Design Reference Guide Page 2): four KPI cards
 * from `GET /tickets/summary`, then the Active | Resolved segmented filter over
 * the paginated own-ticket table.
 */
export default function ComplainantDashboard() {
  const navigate = useNavigate();

  const [scope, setScope] = useState('active');
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState(null);

  const listParams = useMemo(() => ({ scope, limit: PAGE_SIZE }), [scope]);
  const { items, meta, page, setPage, loading, error, reload } = usePaginatedQuery(
    ticketsApi.list,
    listParams
  );

  useEffect(() => {
    let cancelled = false;

    ticketsApi
      .summary()
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
        setSummaryError(null);
      })
      .catch((summaryFailure) => {
        if (cancelled) return;
        setSummary(null);
        setSummaryError(getApiError(summaryFailure).message);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const cards = summary ? summaryToCards(summary) : SUMMARY_PLACEHOLDERS;
  const emptyMessage =
    scope === 'active' ? 'No active grievances.' : 'No resolved or closed grievances.';

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className="page-title">My Grievances</h1>
          <p className="page-subtitle">Track and manage your submitted complaints.</p>
        </div>
        <Button onClick={() => navigate('/tickets/new')}>+ Submit New Grievance</Button>
      </header>

      {summaryError ? (
        <InlineAlert variant="error" title="Could not load your summary">
          {summaryError}
        </InlineAlert>
      ) : null}

      <section aria-label="Grievance summary">
        <KpiCardRow items={cards} />
      </section>

      <section className={styles.records} aria-label="Submitted records">
        <div className={styles.recordsHeader}>
          <h2 className={styles.recordsTitle}>Submitted Records</h2>
          <SegmentedSwitch
            options={SCOPE_OPTIONS}
            value={scope}
            onChange={setScope}
            ariaLabel="Filter grievances"
          />
        </div>

        {error ? (
          <InlineAlert variant="error" title="Could not load your grievances">
            {getApiError(error).message}
            <div className={styles.retryRow}>
              <Button variant="secondary" onClick={reload}>
                Try Again
              </Button>
            </div>
          </InlineAlert>
        ) : loading ? (
          <Spinner label="Loading grievances…" />
        ) : (
          <DataTable
            columns={COLUMNS}
            rows={items}
            rowKey={(ticket) => ticket.id}
            emptyMessage={emptyMessage}
          />
        )}

        {meta && !error ? (
          <PaginationBar
            page={meta.page ?? page}
            totalPages={meta.totalPages ?? 1}
            onChange={setPage}
          />
        ) : null}
      </section>
    </div>
  );
}
