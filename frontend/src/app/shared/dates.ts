/**
 * The backend stores calendar dates (@Temporal(DATE)). A Date serialised by JSON.stringify is UTC,
 * so a local midnight in UTC+1 would become the previous day: send local yyyy-MM-dd strings instead.
 */
export function toApiDate(value: Date | string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

/** ISO string from the API -> Date for the datepicker. */
export function fromApiDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
