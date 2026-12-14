import { useEffect, useState } from 'react';
import adminApi from '../../../api/admin.api';
import { getApiError } from '../../../api/axiosClient';
import { AUDIT_ACTION_VALUES } from '../../../constants/auditActions';
import { ROLE_LABELS } from '../../../constants/roles';
import { downloadBlob } from '../../../utils/downloadBlob';
import { formatDate } from '../../../utils/formatDate';
import Button from '../../../components/ui/Button';
import CalloutBox from '../../../components/ui/CalloutBox';
import DataTable from '../../../components/ui/DataTable';
import FormField from '../../../components/ui/FormField';
import InlineAlert from '../../../components/ui/InlineAlert';
import PaginationBar from '../../../components/ui/PaginationBar';
import Spinner from '../../../components/ui/Spinner';
import styles from './AuditLogsPanel.module.css';

const PAGE_SIZE = 10;

/**
 * Date inputs are calendar days while the API is UTC and the table renders IST
 * (D-23), so a picked day is interpreted as an IST day: `from` is its start and
 * `to` is its end. Without the end-of-day bound an End Date would exclude
 * everything after midnight UTC on that day.
 */
function startOfDayIso(date) {
  return new Date(`${date}T00:00:00+05:30`).toISOString();
}

function endOfDayIso(date) {
  return new Date(`${date}T23:59:59.999+05:30`).toISOString();
}

function buildFilters({ action, startDate, endDate }) {
  const filters = {};
  if (action) filters.action = action;
  if (startDate) filters.from = startOfDayIso(startDate);
  if (endDate) filters.to = endOfDayIso(endDate);
  return filters;
}

function shortId(value) {
  if (!value) return '—';
  const text = String(value);
  return text.length > 8 ? `${text.slice(0, 8)}…` : text;
}

function actorName(log) {
  if (!log.actor) return 'System';
  return log.actor.name ?? shortId(log.actor.id);
}

function roleLabel(role) {
  if (role === 'SYSTEM') return 'System';
  return ROLE_LABELS[role] ?? role ?? '—';
}

function prettyJson(value) {
  return value == null ? 'null' : JSON.stringify(value, null, 2);
}

function DetailBlock({ label, value }) {
  return (
    <div className={styles.detailBlock}>
      <h4 className={styles.detailLabel}>{label}</h4>
      <pre className={styles.detailValue}>{prettyJson(value)}</pre>
    </div>
  );
}

/**
 * Immutable audit-log browser (FE-11, Design Reference Guide Page 6).
 *
 * Read-only by design: the panel filters, paginates, expands one entry's
 * before/after/metadata JSON and exports CSV through the authenticated axios
 * blob. There is deliberately no edit/delete control anywhere.
 */
export default function AuditLogsPanel() {
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [action, setAction] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);

  const [expandedId, setExpandedId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadLogs() {
      setLoading(true);
      setLoadError(null);

      try {
        const result = await adminApi.auditLogs({
          page,
          limit: PAGE_SIZE,
          ...buildFilters({ action, startDate, endDate }),
        });
        if (cancelled) return;
        setLogs(result.items);
        setMeta(result.meta);
      } catch (error) {
        if (cancelled) return;
        setLogs([]);
        setMeta(null);
        setLoadError(getApiError(error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadLogs();

    return () => {
      cancelled = true;
    };
  }, [action, startDate, endDate, page, reloadToken]);

  const hasFilters = Boolean(action || startDate || endDate);
  const expandedLog = logs.find((log) => log.id === expandedId) ?? null;

  function resetToFirstPage() {
    setPage(1);
    setExpandedId(null);
  }

  function handlePageChange(nextPage) {
    setPage(nextPage);
    setExpandedId(null);
  }

  function toggleDetails(logId) {
    setExpandedId((current) => (current === logId ? null : logId));
  }

  async function handleExport() {
    setExporting(true);
    setExportError(null);
    setNotice(null);

    try {
      const { blob, filename, truncated } = await adminApi.exportAuditLogs({
        ...buildFilters({ action, startDate, endDate }),
        format: 'csv',
      });

      downloadBlob(blob, filename);
      setNotice(
        truncated
          ? {
              variant: 'info',
              message: `Export truncated to the first 10,000 rows. ${filename} was downloaded.`,
            }
          : { variant: 'success', message: `Audit log export downloaded as ${filename}.` }
      );
    } catch (error) {
      setExportError(getApiError(error).message);
    } finally {
      setExporting(false);
    }
  }

  const columns = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (log) => (
        <span className={styles.timestamp} title={log.createdAt ?? undefined}>
          {formatDate(log.createdAt) || '—'}
        </span>
      ),
    },
    { key: 'actor', header: 'Actor', render: actorName },
    { key: 'role', header: 'Role', render: (log) => roleLabel(log.actorRole) },
    {
      key: 'action',
      header: 'Action',
      render: (log) => <code className={styles.action}>{log.action}</code>,
    },
    {
      key: 'target',
      header: 'Target',
      render: (log) => (
        <span className={styles.target}>
          <span className={styles.targetType}>{log.targetType}</span>
          {log.targetId ? (
            <code className={styles.targetId} title={log.targetId}>
              {shortId(log.targetId)}
            </code>
          ) : null}
        </span>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      render: (log) => (
        <button
          type="button"
          className={styles.actionButton}
          aria-expanded={expandedId === log.id}
          onClick={() => toggleDetails(log.id)}
        >
          {expandedId === log.id ? 'Hide' : 'Details'}
        </button>
      ),
    },
  ];

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <h2 className={styles.title}>Audit Logs</h2>
        <Button onClick={handleExport} disabled={exporting}>
          {exporting ? 'Exporting…' : 'Export CSV'}
        </Button>
      </div>

      <div className={styles.filters}>
        <FormField id="audit-action" label="Action Type">
          <select
            id="audit-action"
            value={action}
            onChange={(event) => {
              setAction(event.target.value);
              resetToFirstPage();
            }}
          >
            <option value="">All Actions</option>
            {AUDIT_ACTION_VALUES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </FormField>

        <FormField id="audit-from" label="Start Date">
          <input
            id="audit-from"
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(event) => {
              setStartDate(event.target.value);
              resetToFirstPage();
            }}
          />
        </FormField>

        <FormField id="audit-to" label="End Date">
          <input
            id="audit-to"
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => {
              setEndDate(event.target.value);
              resetToFirstPage();
            }}
          />
        </FormField>
      </div>

      {notice ? (
        <InlineAlert
          variant={notice.variant}
          title={notice.variant === 'success' ? 'Export complete' : 'Export notice'}
        >
          {notice.message}
        </InlineAlert>
      ) : null}

      {exportError ? (
        <InlineAlert variant="error" title="Export failed">
          {exportError}
        </InlineAlert>
      ) : null}

      {loadError ? (
        <InlineAlert variant="error" title="Could not load audit logs">
          {loadError}
        </InlineAlert>
      ) : null}

      {loading ? (
        <Spinner label="Loading audit logs…" />
      ) : (
        <DataTable
          columns={columns}
          rows={logs}
          rowKey={(log) => log.id}
          emptyMessage={
            hasFilters ? 'No audit records match these filters.' : 'No audit records yet.'
          }
        />
      )}

      {expandedLog ? (
        <CalloutBox title={`Details — ${expandedLog.action}`}>
          <div className={styles.detailsGrid}>
            <DetailBlock label="Before" value={expandedLog.beforeState} />
            <DetailBlock label="After" value={expandedLog.afterState} />
            <DetailBlock label="Metadata" value={expandedLog.metadata} />
          </div>
        </CalloutBox>
      ) : null}

      {meta ? (
        <PaginationBar
          page={meta.page ?? page}
          totalPages={meta.totalPages ?? 1}
          onChange={handlePageChange}
        />
      ) : null}

      {loadError && !loading ? (
        <div>
          <Button variant="secondary" onClick={() => setReloadToken((token) => token + 1)}>
            Retry
          </Button>
        </div>
      ) : null}
    </div>
  );
}
