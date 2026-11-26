import type { ReactNode } from 'react';

export function PageHead({
  title,
  badge,
  sub,
  actions,
  className,
}: {
  title: ReactNode;
  badge?: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={className ? `page-head ${className}` : 'page-head'}>
      <div>
        <div className="title-row">
          <h1>{title}</h1>
          {badge}
        </div>
        {sub ? <p className="muted">{sub}</p> : null}
      </div>
      {actions ? <div className="actions">{actions}</div> : null}
    </header>
  );
}
