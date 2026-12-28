import { formatDate, formatDateTime, toISODate, parseDate, parseDateTime } from '../lib/format';

/** A date or a date and time, US style, in a <time> element. */
export function DateText({
  value,
  withTime = false,
  className,
}: {
  value: string;
  withTime?: boolean;
  className?: string;
}) {
  const machine = withTime ? value : toISODate(parseDate(value));
  return (
    <time dateTime={machine} className={className ? `mono ${className}` : 'mono'}>
      {withTime ? formatDateTime(parseDateTime(value)) : formatDate(value)}
    </time>
  );
}
