import { formatCount } from '../lib/format';

/** "26–50 of 5,000" with buttons for the previous and next page (TAB-3). */
export function Pager({
  page,
  pageSize,
  total,
  onPage,
  label,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  label: string;
}) {
  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className="pager" aria-label={`${label} pages`}>
      <span className="range" aria-live="polite">
        {first > total
          ? `${formatCount(total)} in all`
          : `${formatCount(first)}–${formatCount(last)} of ${formatCount(total)}`}
      </span>
      <button type="button" className="btn quiet small" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <button type="button" className="btn quiet small" disabled={page >= lastPage} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}
