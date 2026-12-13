import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { classNames } from '../../utils/classNames';
import styles from './InlineAlert.module.css';

const ICONS = {
  error: AlertCircle,
  success: CheckCircle2,
  info: Info,
};

export default function InlineAlert({ variant = 'info', title = null, children, className = '' }) {
  const Icon = ICONS[variant] ?? Info;
  const role = variant === 'error' ? 'alert' : 'status';

  return (
    <div className={classNames(styles.alert, styles[variant], className)} role={role}>
      <Icon className={styles.icon} size={18} aria-hidden="true" />
      <div>
        {title ? <p className={styles.title}>{title}</p> : null}
        {children ? <div className={styles.body}>{children}</div> : null}
      </div>
    </div>
  );
}
