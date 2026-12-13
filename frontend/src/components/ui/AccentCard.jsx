import { classNames } from '../../utils/classNames';
import styles from './AccentCard.module.css';

/**
 * White elevated content card with a 4px top accent bar.
 * variant: 'default' (royal blue) | 'urgent' (crimson)
 */
export default function AccentCard({
  variant = 'default',
  title = null,
  children,
  className = '',
  ...rest
}) {
  const tone = variant === 'urgent' ? styles.urgent : styles.default;

  return (
    <section className={classNames(styles.card, tone, className)} {...rest}>
      {title ? <h2 className={styles.title}>{title}</h2> : null}
      {children}
    </section>
  );
}
