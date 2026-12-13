import { useState } from 'react';
import AccentCard from '../../components/ui/AccentCard';
import Button from '../../components/ui/Button';
import CalloutBox from '../../components/ui/CalloutBox';
import DataTable from '../../components/ui/DataTable';
import FormField from '../../components/ui/FormField';
import InlineAlert from '../../components/ui/InlineAlert';
import KpiCard, { KpiCardRow } from '../../components/ui/KpiCard';
import Modal from '../../components/ui/Modal';
import PaginationBar from '../../components/ui/PaginationBar';
import SegmentedSwitch from '../../components/ui/SegmentedSwitch';
import Spinner from '../../components/ui/Spinner';
import StatusText from '../../components/ui/StatusText';
import { TICKET_STATUSES } from '../../constants/statuses';
import { formatDate } from '../../utils/formatDate';
import styles from './GalleryPage.module.css';

const SEGMENT_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'resolved', label: 'Resolved' },
];

const TABLE_COLUMNS = [
  { key: 'ticketNumber', header: 'Ticket ID' },
  { key: 'subject', header: 'Subject' },
  { key: 'category', header: 'Category' },
  { key: 'status', header: 'Status', render: (row) => <StatusText status={row.status} /> },
  { key: 'updated', header: 'Updated' },
  { key: 'action', header: 'Action', render: () => <a href="#gallery">View</a> },
];

const TABLE_ROWS = [
  {
    id: '1',
    ticketNumber: 'GRV-2026-00014',
    subject: 'Lab attendance mismatch',
    category: 'Academic/Exam',
    status: 'OPEN',
    updated: formatDate('2026-12-13T09:00:00.000Z'),
  },
  {
    id: '2',
    ticketNumber: 'GRV-2026-00009',
    subject: 'Caution deposit delay',
    category: 'Accounts',
    status: 'WAITING_FOR_INFORMATION',
    updated: formatDate('2026-12-12T11:45:00.000Z'),
  },
];

const KPI_ITEMS = [
  { key: 'total', label: 'Total Submitted', value: '04' },
  { key: 'open', label: 'Open / In Review', value: '02' },
  { key: 'waiting', label: 'Awaiting Reply', value: '01', tone: 'urgent' },
  { key: 'resolved', label: 'Resolved', value: '01', tone: 'success' },
];

export default function GalleryPage() {
  const [segment, setSegment] = useState('active');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className={styles.page} data-testid="gallery-page">
      <header className={styles.pageHeader}>
        <div>
          <h1 className="page-title">Design System Gallery</h1>
          <p className="page-subtitle">Every shared primitive in one place.</p>
        </div>
        <Button>Primary Action</Button>
      </header>

      <section className={styles.section} aria-labelledby="gallery-cards">
        <h2 id="gallery-cards" className={styles.sectionTitle}>
          Accent cards
        </h2>
        <div className={styles.gridTwo}>
          <AccentCard title="Default Accent Card">
            <p>Royal blue 4px top bar, white surface, 10px radius.</p>
          </AccentCard>
          <AccentCard title="Urgent Accent Card" variant="urgent">
            <p>Crimson top bar for urgent or ragging cases.</p>
          </AccentCard>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="gallery-buttons">
        <h2 id="gallery-buttons" className={styles.sectionTitle}>
          Buttons
        </h2>
        <div className={styles.rowWrap}>
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="success">Success</Button>
          <Button disabled>Disabled</Button>
        </div>
        <p className={styles.note}>
          Destructive actions use the <code>destructive-spacing</code> utility:
        </p>
        <div className={styles.rowWrap}>
          <Button>Primary</Button>
          <Button variant="danger" className="destructive-spacing">
            Destructive
          </Button>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="gallery-switch">
        <h2 id="gallery-switch" className={styles.sectionTitle}>
          Segmented switch
        </h2>
        <SegmentedSwitch
          options={SEGMENT_OPTIONS}
          value={segment}
          onChange={setSegment}
          ariaLabel="Ticket state"
        />
      </section>

      <section className={styles.section} aria-labelledby="gallery-form">
        <h2 id="gallery-form" className={styles.sectionTitle}>
          Form field
        </h2>
        <div className={styles.gridTwo}>
          <FormField id="gallery-subject" label="Subject" required hint="10–150 characters.">
            <input id="gallery-subject" type="text" placeholder="Brief summary" />
          </FormField>
          <FormField id="gallery-email" label="Email" error="Enter a valid email address.">
            <input id="gallery-email" type="email" defaultValue="invalid@" />
          </FormField>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="gallery-status">
        <h2 id="gallery-status" className={styles.sectionTitle}>
          Status text
        </h2>
        <div className={styles.rowWrap}>
          {TICKET_STATUSES.map((status) => (
            <StatusText key={status} status={status} />
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="gallery-kpi">
        <h2 id="gallery-kpi" className={styles.sectionTitle}>
          KPI cards
        </h2>
        <KpiCardRow items={KPI_ITEMS} />
        <div className={styles.spacedTop}>
          <KpiCard label="Single Metric" value="42" tone="urgent" />
        </div>
      </section>

      <section className={styles.section} aria-labelledby="gallery-table">
        <h2 id="gallery-table" className={styles.sectionTitle}>
          Data table
        </h2>
        <DataTable columns={TABLE_COLUMNS} rows={TABLE_ROWS} caption="Submitted records" />
        <div className={styles.spacedTop}>
          <PaginationBar page={page} totalPages={3} onChange={setPage} />
        </div>
      </section>

      <section className={styles.section} aria-labelledby="gallery-alerts">
        <h2 id="gallery-alerts" className={styles.sectionTitle}>
          Inline alerts
        </h2>
        <div className={styles.stack}>
          <InlineAlert variant="info" title="Information">
            This is an informational message.
          </InlineAlert>
          <InlineAlert variant="success" title="Success">
            Your changes were saved.
          </InlineAlert>
          <InlineAlert variant="error" title="Error">
            The request could not be completed.
          </InlineAlert>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="gallery-callout">
        <h2 id="gallery-callout" className={styles.sectionTitle}>
          Callout box
        </h2>
        <CalloutBox title="Official Resolution">
          The committee resolved this grievance after reviewing the submitted records.
        </CalloutBox>
      </section>

      <section className={styles.section} aria-labelledby="gallery-modal">
        <h2 id="gallery-modal" className={styles.sectionTitle}>
          Modal
        </h2>
        <Button onClick={() => setModalOpen(true)}>Open Modal</Button>
        <Modal
          open={modalOpen}
          title="Confirm Action"
          onClose={() => setModalOpen(false)}
          footer={
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Close
            </Button>
          }
        >
          <p>Modal content is injected by the caller.</p>
        </Modal>
      </section>

      <section className={styles.section} aria-labelledby="gallery-spinner">
        <h2 id="gallery-spinner" className={styles.sectionTitle}>
          Spinner
        </h2>
        <Spinner label="Loading records…" />
      </section>
    </div>
  );
}
