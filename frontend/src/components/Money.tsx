import { formatMoney } from '../lib/format';

export function Money({ cents, className }: { cents: number; className?: string }) {
  return <span className={className ? `mono ${className}` : 'mono'}>{formatMoney(cents)}</span>;
}
