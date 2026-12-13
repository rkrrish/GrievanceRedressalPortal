import { classNames } from '../../utils/classNames';
import styles from './Button.module.css';

/**
 * Shared action button. Primary controls are at least 44px tall x 140px wide
 * (Fitts's Law, §4.2). For a destructive action placed after a primary action,
 * add the global `destructive-spacing` utility class.
 */
export default function Button({
  variant = 'primary',
  type = 'button',
  className = '',
  disabled = false,
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      className={classNames(styles.button, styles[variant], className)}
      disabled={disabled}
      {...rest}
    >
      {children}
    </button>
  );
}
