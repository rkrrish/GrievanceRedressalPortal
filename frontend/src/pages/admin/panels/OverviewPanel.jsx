import { useEffect, useState } from 'react';
import adminApi from '../../../api/admin.api';
import { getApiError } from '../../../api/axiosClient';
import { KpiCardRow } from '../../../components/ui/KpiCard';
import Button from '../../../components/ui/Button';
import DataTable from '../../../components/ui/DataTable';
import InlineAlert from '../../../components/ui/InlineAlert';
import Spinner from '../../../components/ui/Spinner';
import { STATUS_LABELS, TICKET_STATUSES } from '../../../constants/statuses';
import styles from './OverviewPanel.module.css';

/** A ticket is "open" until it is RESOLVED or CLOSED (D.2 `scope=active`). */
const TERMINAL_STATUSES = new Set(['RESOLVED', 'CLOSED']);

/**
 * System statistics overview (FE-11): four aggregate KPI cards plus small
 * per-status and per-committee tables from `GET /admin/stats`.
 *
 * ADMIN never reads ticket content (D-12) and `AdminStats` is aggregate-only,
 * so nothing on this panel can leak a subject, description or complainant.
 */
export default function OverviewPanel() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadStats() {
      setLoading(true);
      setLoadError(null);

      try {
        const result = await adminApi.stats();
        if (!cancelled) setStats(result);
      } catch (error) {
        if (cancelled) return;
        setStats(null);
        setLoadError(getApiError(error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadStats();

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const byStatus = stats?.tickets?.byStatus ?? {};
  const openInProgress = TICKET_STATUSES.filter((status) => !TERMINAL_STATUSES.has(status)).reduce(
    (sum, status) => sum + (byStatus[status] ?? 0),
    0
  );
  const resolvedOrClosed = (byStatus.RESOLVED ?? 0) + (byStatus.CLOSED ?? 0);

  const kpiItems = stats
    ? [
        { key: 'total', label: 'Total Grievances', value: stats.tickets.total },
        { key: 'open', label: 'Open / In-Progress', value: openInProgress },
        { key: 'resolved', label: 'Resolved / Closed', value: resolvedOrClosed },
        { key: 'users', label: 'Active Users', value: stats.users.active },
      ]
    : [];

  const statusRows = TICKET_STATUSES.map((status) => ({
    status,
    label: STATUS_LABELS[status] ?? status,
    count: byStatus[status] ?? 0,
  }));

  const committeeRows = stats?.tickets?.byCommittee ?? [];

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <h2 className={styles.title}>System Overview</h2>
      </div>

      {loadError ? (
        <InlineAlert variant="error" title="Could not load system statistics">
          {loadError}
        </InlineAlert>
      ) : null}

      {loading ? (
        <Spinner label="Loading system statistics…" />
      ) : (
        <>
          <KpiCardRow items={kpiItems} />

          <div className={styles.tables}>
            <section className={styles.section} aria-label="Grievances by status">
              <h3 className={styles.sectionTitle}>Grievances by Status</h3>
              <DataTable
                columns={[
                  { key: 'label', header: 'Status' },
                  { key: 'count', header: 'Grievances' },
                ]}
                rows={statusRows}
                rowKey={(row) => row.status}
                emptyMessage="No status data available."
              />
            </section>

            <section className={styles.section} aria-label="Grievances by committee">
              <h3 className={styles.sectionTitle}>Grievances by Committee</h3>
              <DataTable
                columns={[
                  { key: 'name', header: 'Committee' },
                  { key: 'code', header: 'Code' },
                  { key: 'count', header: 'Grievances' },
                ]}
                rows={committeeRows}
                rowKey={(row) => row.committeeId}
                emptyMessage="No committee data available."
              />
            </section>
          </div>
        </>
      )}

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
