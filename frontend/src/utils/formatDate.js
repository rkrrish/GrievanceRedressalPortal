const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const DATE_ONLY_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

function toDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Format an ISO-8601 UTC timestamp for display in IST (Addendum D-23).
 * Returns an empty string for missing or invalid values so pages can render
 * timestamps defensively.
 */
export function formatDate(value) {
  const date = toDate(value);
  if (!date) return '';
  return DATE_TIME_FORMATTER.format(date).replace(/\b(am|pm)\b/i, (match) => match.toUpperCase());
}

export function formatDateOnly(value) {
  const date = toDate(value);
  if (!date) return '';
  return DATE_ONLY_FORMATTER.format(date);
}
