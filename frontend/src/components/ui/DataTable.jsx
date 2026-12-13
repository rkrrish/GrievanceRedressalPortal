import { classNames } from '../../utils/classNames';
import styles from './DataTable.module.css';

const MAX_COLUMNS = 6;

/**
 * Accessible read-only table, capped at six columns (Miller's Law, §4.2).
 * columns: [{ key, header, render?(row), className? }]
 */
export default function DataTable({
  columns = [],
  rows = [],
  rowKey = (row) => row.id,
  emptyMessage = 'No records found.',
  caption = null,
  className = '',
}) {
  if (import.meta.env.MODE !== 'production' && columns.length > MAX_COLUMNS) {
    console.warn(
      `[DataTable] ${columns.length} columns supplied; at most ${MAX_COLUMNS} are allowed (§4.2).`
    );
  }

  return (
    <div className={classNames(styles.wrapper, className)}>
      <table className={styles.table}>
        {caption ? <caption className={styles.caption}>{caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={column.className}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td className={styles.empty} colSpan={Math.max(1, columns.length)}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((column) => (
                  <td key={column.key} className={column.className}>
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
