import { Link } from 'react-router-dom';
import styles from './ticket.module.css';

/**
 * Detail page header (FE-04, Design Reference Guide Page 5).
 *
 * The back link returns to the caller's role home list and the serif title
 * carries the ticket number plus subject.
 *
 * @param {{ticket: object, backTo: string}} props
 */
export default function CaseHeader({ ticket, backTo }) {
  return (
    <header className={styles.header}>
      <Link className={styles.backLink} to={backTo}>
        &lt; Back to List
      </Link>
      <h1 className="page-title">
        {ticket.ticketNumber}: {ticket.subject}
      </h1>
    </header>
  );
}
