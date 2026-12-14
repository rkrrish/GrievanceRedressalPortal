import AccentCard from '../ui/AccentCard';
import StatusText from '../ui/StatusText';
import { ROLES } from '../../constants/roles';
import ResolutionCallout from './ResolutionCallout';
import styles from './ticket.module.css';

const PROFILE_FIELDS = [
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['department', 'Department'],
  ['institutionalId', 'Institutional ID'],
];

function complainantLabel(complainant) {
  if (!complainant?.name) return '';
  return complainant.designation
    ? `${complainant.name} (${complainant.designation})`
    : complainant.name;
}

/**
 * Details card (FE-04, Design Reference Guide Page 5).
 *
 * The 4px top accent is crimson for URGENT tickets. `role` gates the full
 * complainant profile block (D-19): only COMMITTEE_FACULTY may see contact
 * fields, and then only the ones actually present in the DTO. `children` is the
 * stable AttachmentsSlot rendered between the description and the resolution.
 *
 * @param {{ticket: object, role?: string, children?: React.ReactNode}} props
 */
export default function CaseDetailsCard({ ticket, role = null, children = null }) {
  const complainant = ticket.complainant;
  const showProfile = role === ROLES.COMMITTEE_FACULTY && Boolean(complainant);
  const profileEntries = showProfile
    ? PROFILE_FIELDS.filter(([key]) => Boolean(complainant[key]))
    : [];

  return (
    <AccentCard
      variant={ticket.priority === 'URGENT' ? 'urgent' : 'default'}
      className={styles.detailsCard}
    >
      <dl className={styles.factGrid}>
        <div className={styles.fact}>
          <dt>Category</dt>
          <dd>{ticket.category?.name ?? '—'}</dd>
        </div>
        <div className={styles.fact}>
          <dt>Status</dt>
          <dd>
            <StatusText status={ticket.status} />
          </dd>
        </div>
        {complainant ? (
          <div className={styles.fact}>
            <dt>Complainant</dt>
            <dd>{complainantLabel(complainant)}</dd>
          </div>
        ) : null}
      </dl>

      {profileEntries.length > 0 ? (
        <section className={styles.section} aria-label="Complainant details">
          <h2 className={styles.sectionTitle}>Complainant Details</h2>
          <dl className={styles.factGrid}>
            {profileEntries.map(([key, label]) => (
              <div key={key} className={styles.fact}>
                <dt>{label}</dt>
                <dd>{complainant[key]}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Description</h2>
        <p className={styles.description}>{ticket.description}</p>
      </section>

      {children}

      <ResolutionCallout resolution={ticket.resolution} />
    </AccentCard>
  );
}
