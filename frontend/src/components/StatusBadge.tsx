import { statusName, type Status } from '../lib/stages';

/** A contact's status: a pill with a tint (concern 11). */
export function StatusBadge({ status }: { status: Status }) {
  return <span className={`status-badge ${status}`}>{statusName(status)}</span>;
}
