/** Join truthy class names, keeping CSS-module class hashes intact. */
export function classNames(...values) {
  return values.filter(Boolean).join(' ');
}
