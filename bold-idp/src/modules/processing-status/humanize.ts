/** "ReviewRequired" -> "Review Required"; values that already have spaces are returned unchanged. */
export function humanizeStatus(value: string | null | undefined): string {
  if (!value) return '—';
  return value.replace(/([a-z])([A-Z])/g, '$1 $2');
}
