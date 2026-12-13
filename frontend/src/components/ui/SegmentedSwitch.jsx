import { classNames } from '../../utils/classNames';
import styles from './SegmentedSwitch.module.css';

/**
 * Two-or-more option pill switch. The active option is a crimson pill.
 * options: [{ value, label }]
 */
export default function SegmentedSwitch({
  options = [],
  value,
  onChange = () => {},
  ariaLabel = 'Filter',
  className = '',
}) {
  return (
    <div className={classNames(styles.group, className)} role="group" aria-label={ariaLabel}>
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            className={classNames(styles.option, isActive && styles.active)}
            aria-pressed={isActive}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
