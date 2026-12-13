import { classNames } from '../../utils/classNames';
import styles from './CalloutBox.module.css';

/**
 * Left-bordered note / official-resolution box inside a card.
 */
export default function CalloutBox({ title = null, children, className = '', ...rest }) {
  return (
    <aside className={classNames(styles.callout, className)} {...rest}>
      {title ? <h3 className={styles.title}>{title}</h3> : null}
      <div className={styles.body}>{children}</div>
    </aside>
  );
}
