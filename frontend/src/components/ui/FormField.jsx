import { classNames } from '../../utils/classNames';
import styles from './FormField.module.css';

/**
 * Label + control + hint/error wrapper. Pass the input as children and keep the
 * control's id equal to htmlFor.
 */
export default function FormField({
  id,
  label,
  hint = null,
  error = null,
  required = false,
  children,
  className = '',
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={classNames(styles.field, className)}>
      <label className={styles.label} htmlFor={id}>
        {label}
        {required ? (
          <span className={styles.required} aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
