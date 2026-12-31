import type { ReactNode } from 'react';

/** A labelled figure on a record page. */
export function Figure({
  label,
  children,
  sub,
  tone,
}: {
  label: string;
  children: ReactNode;
  sub?: ReactNode;
  tone?: 'late';
}) {
  return (
    <div className="panel figure-tile">
      <div className="label">{label}</div>
      <div className={tone ? `value ${tone}` : 'value'}>{children}</div>
      {sub ? <div className="sub">{sub}</div> : null}
    </div>
  );
}
