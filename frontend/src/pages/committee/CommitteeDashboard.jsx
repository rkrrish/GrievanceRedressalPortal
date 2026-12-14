import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import catalogApi from '../../api/catalog.api';
import ticketsApi from '../../api/tickets.api';
import { getApiError } from '../../api/axiosClient';
import DataTable from '../../components/ui/DataTable';
import FormField from '../../components/ui/FormField';
import InlineAlert from '../../components/ui/InlineAlert';
import { KpiCardRow } from '../../components/ui/KpiCard';
import PaginationBar from '../../components/ui/PaginationBar';
import SegmentedSwitch from '../../components/ui/SegmentedSwitch';
import Spinner from '../../components/ui/Spinner';
import StatusText from '../../components/ui/StatusText';
import { useAuth } from '../../context/AuthContext';
import {
  PRIORITIES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TICKET_STATUSES,
} from '../../constants/statuses';
import { formatDate } from '../../utils/formatDate';
import styles from './CommitteeDashboard.module.css';

const PAGE_SIZE = 10;
const ASSIGNED_PATH = '/committee/assigned';
const URGENT_PRIORITY = 'URGENT';

const CASE_SCOPE_OPTIONS = [
  { value: 'all', label: 'All Cases' },
  { value: 'mine', label: 'My Cases' },
];

/**
 * Complainant cell (D-19): the DTO decides what the caller may see, and the UI
 * deliberately reads only `name` + `designation` so a fuller payload for
 * COMMITTEE_FACULTY (or any accidental extra field) can never leak here.
 */
function complainantLabel(complainant) {
  if (!complainant?.name) return '—';
  return complainant.designation
    ? `${complainant.name} (${complainant.designation})`
    : complainant.name;
}

function buildListParams({ page, committeeId, status, priority, assignedToMe }) {
  const params = { page, limit: PAGE_SIZE };
  if (committeeId) params.committeeId = committeeId;
  if (status) params.status = status;
  if (priority) params.priority = priority;
  if (assignedToMe) params.assignedToMe = 'true';
  return params;
}

/**
 * Committee queue (FE-03, Design Reference Guide Page 4).
 *
 * One component serves both routes: `/committee` lists every case in scope and
 * `/committee/assigned` presets `assignedToMe=true` (Addendum D-26). The
 * segmented switch mirrors those two routes, all filters are applied
 * server-side (D.2), and the KPI cards come from `GET /tickets/summary`.
 */
export default function CommitteeDashboard() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const assignedToMe = pathname === ASSIGNED_PATH;
  const committeeIds = useMemo(() => user?.committeeIds ?? [], [user]);

  const [committeeId, setCommitteeId] = useState(() => committeeIds[0] ?? '');
  const [committees, setCommittees] = useState([]);
  const [committeesError, setCommitteesError] = useState(null);
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [page, setPage] = useState(1);

  // Committee names come from the catalog; AuthUser only carries the ids.
  useEffect(() => {
    let cancelled = false;

    catalogApi
      .listCommittees()
      .then((items) => {
        if (!cancelled) setCommittees(items);
      })
      .catch((error) => {
        if (!cancelled) setCommitteesError(getApiError(error).message);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Summary is committee-scoped only; the All/My segment does not change KPIs.
  useEffect(() => {
    let cancelled = false;

    async function loadSummary() {
      setSummaryError(null);

      try {
        const data = await ticketsApi.getTicketSummary(committeeId ? { committeeId } : {});
        if (!cancelled) setSummary(data);
      } catch (error) {
        if (cancelled) return;
        setSummary(null);
        setSummaryError(getApiError(error).message);
      }
    }

    loadSummary();

    return () => {
      cancelled = true;
    };
  }, [committeeId]);

  useEffect(() => {
    let cancelled = false;

    async function loadTickets() {
      setLoading(true);
      setLoadError(null);

      try {
        const params = buildListParams({ page, committeeId, status, priority, assignedToMe });
        const result = await ticketsApi.listTickets(params);
        if (cancelled) return;
        setTickets(result.items);
        setMeta(result.meta);
      } catch (error) {
        if (cancelled) return;
        setTickets([]);
        setMeta(null);
        setLoadError(getApiError(error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadTickets();

    return () => {
      cancelled = true;
    };
  }, [page, committeeId, status, priority, assignedToMe]);

  // A route change (nav link) can happen while a filter page is open.
  useEffect(() => {
    setPage(1);
  }, [assignedToMe]);

  const committeeOptions = useMemo(() => {
    const names = new Map(committees.map((committee) => [committee.id, committee.name]));
    return committeeIds.map((id) => ({ id, name: names.get(id) ?? id }));
  }, [committees, committeeIds]);

  const selectedCommitteeName =
    committeeOptions.find((option) => option.id === committeeId)?.name ?? '';
  const pageTitle = selectedCommitteeName
    ? `Committee Redressal Queue — ${selectedCommitteeName}`
    : 'Committee Redressal Queue';

  const byStatus = summary?.byStatus ?? {};
  const kpiItems = [
    {
      key: 'unassigned',
      label: 'Unassigned',
      value: summary ? summary.unassigned ?? 0 : '–',
    },
    {
      key: 'in-progress',
      label: 'In Progress',
      value: summary ? (byStatus.ASSIGNED ?? 0) + (byStatus.IN_PROGRESS ?? 0) : '–',
    },
    {
      key: 'waiting',
      label: 'Waiting on User',
      value: summary ? byStatus.WAITING_FOR_INFORMATION ?? 0 : '–',
    },
    {
      key: 'resolved',
      label: 'Resolved',
      value: summary ? byStatus.RESOLVED ?? 0 : '–',
    },
  ];

  const columns = [
    {
      key: 'ticketNumber',
      header: 'Ticket ID',
      render: (ticket) => (
        <Link className={styles.ticketLink} to={`/tickets/${ticket.id}`}>
          {ticket.ticketNumber}
        </Link>
      ),
    },
    { key: 'subject', header: 'Subject' },
    {
      key: 'complainant',
      header: 'Complainant',
      render: (ticket) => complainantLabel(ticket.complainant),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (ticket) => (
        <span className={ticket.priority === URGENT_PRIORITY ? styles.urgent : undefined}>
          {PRIORITY_LABELS[ticket.priority] ?? ticket.priority}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (ticket) => <StatusText status={ticket.status} />,
    },
    {
      key: 'updatedAt',
      header: 'Updated',
      render: (ticket) => formatDate(ticket.lastActivityAt ?? ticket.updatedAt) || '—',
    },
  ];

  function handleCommitteeChange(event) {
    setCommitteeId(event.target.value);
    setPage(1);
  }

  function handleStatusChange(event) {
    setStatus(event.target.value);
    setPage(1);
  }

  function handlePriorityChange(event) {
    setPriority(event.target.value);
    setPage(1);
  }

  function handleCaseScopeChange(value) {
    setPage(1);
    navigate(value === 'mine' ? ASSIGNED_PATH : '/committee');
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div className={styles.titleRow}>
          <h1 className="page-title">{pageTitle}</h1>

          {committeeIds.length > 1 ? (
            <FormField id="committee-switcher" label="Committee" className={styles.committeePicker}>
              <select id="committee-switcher" value={committeeId} onChange={handleCommitteeChange}>
                {committeeOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </FormField>
          ) : null}
        </div>

        <p className="page-subtitle">Review, investigate, and resolve assigned grievances.</p>
      </header>

      <section className={styles.kpiSection} aria-label="Queue summary">
        <KpiCardRow items={kpiItems} />
      </section>

      {summaryError ? (
        <InlineAlert variant="error" title="Summary unavailable">
          {summaryError}
        </InlineAlert>
      ) : null}

      {committeesError ? (
        <InlineAlert variant="error" title="Committees unavailable">
          {committeesError}
        </InlineAlert>
      ) : null}

      <div className={styles.filters}>
        <FormField id="committee-status-filter" label="Status">
          <select id="committee-status-filter" value={status} onChange={handleStatusChange}>
            <option value="">All Statuses</option>
            {TICKET_STATUSES.map((option) => (
              <option key={option} value={option}>
                {STATUS_LABELS[option] ?? option}
              </option>
            ))}
          </select>
        </FormField>

        <FormField id="committee-priority-filter" label="Priority">
          <select id="committee-priority-filter" value={priority} onChange={handlePriorityChange}>
            <option value="">All Priorities</option>
            {PRIORITIES.map((option) => (
              <option key={option} value={option}>
                {PRIORITY_LABELS[option] ?? option}
              </option>
            ))}
          </select>
        </FormField>

        <div className={styles.caseSwitch}>
          <SegmentedSwitch
            options={CASE_SCOPE_OPTIONS}
            value={assignedToMe ? 'mine' : 'all'}
            onChange={handleCaseScopeChange}
            ariaLabel="Case scope"
          />
        </div>
      </div>

      {loadError ? (
        <InlineAlert variant="error" title="Could not load tickets">
          {loadError}
        </InlineAlert>
      ) : null}

      {loading ? (
        <Spinner label="Loading tickets…" />
      ) : (
        <DataTable
          columns={columns}
          rows={tickets}
          rowKey={(ticket) => ticket.id}
          emptyMessage="No tickets match these filters."
        />
      )}

      {meta ? (
        <PaginationBar
          page={meta.page ?? page}
          totalPages={meta.totalPages ?? 1}
          onChange={setPage}
        />
      ) : null}
    </div>
  );
}
