import { Link } from 'react-router';
import { ApiError } from '../api/client';
import { PageHead } from './PageHead';

/** What a record page shows while it loads, or when the record isn't there. */
export function RecordStates({
  error,
  isLoading,
  noun,
  listPath,
}: {
  error: unknown;
  isLoading: boolean;
  noun: string;
  listPath: string;
}) {
  if (isLoading) {
    return (
      <>
        <PageHead title={`Loading the ${noun}…`} />
      </>
    );
  }
  const missing = error instanceof ApiError && error.status === 404;
  return (
    <>
      <PageHead title={missing ? `This ${noun} doesn't exist` : `The ${noun} couldn't be loaded`} />
      <div className="panel">
        <p>
          {missing ? `It may have been deleted. ` : 'Check that npm run dev is still running, then refresh the page. '}
          <Link to={listPath}>Go to all {noun === 'organization' ? 'organizations' : `${noun}s`}</Link>.
        </p>
      </div>
    </>
  );
}
