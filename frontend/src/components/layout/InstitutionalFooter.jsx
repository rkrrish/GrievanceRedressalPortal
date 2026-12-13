import styles from './InstitutionalFooter.module.css';

export default function InstitutionalFooter() {
  return (
    <footer className={styles.footer} data-testid="institutional-footer">
      <div className={styles.inner}>
        <section className={styles.column} aria-labelledby="footer-guidelines">
          <h2 id="footer-guidelines" className={styles.heading}>
            Portal Guidelines
          </h2>
          <ul className={styles.list}>
            <li>Grievance Policy</li>
            <li>Committee Charter</li>
          </ul>
        </section>

        <section className={styles.column} aria-labelledby="footer-contact">
          <h2 id="footer-contact" className={styles.heading}>
            Contact Support
          </h2>
          <ul className={styles.list}>
            <li>
              <a className={styles.link} href="mailto:support@resolve-with-0.edu">
                support@resolve-with-0.edu
              </a>
            </li>
            <li>Helpdesk Ext: 100</li>
          </ul>
        </section>

        <section className={styles.column} aria-labelledby="footer-system">
          <h2 id="footer-system" className={styles.heading}>
            System Info
          </h2>
          <ul className={styles.list}>
            <li>Resolve-with-0 Portal</li>
            <li>v1.0 Prototype</li>
          </ul>
        </section>
      </div>
      <p className={styles.copyright}>
        © {new Date().getFullYear()} Resolve-with-0. All rights reserved.
      </p>
    </footer>
  );
}
