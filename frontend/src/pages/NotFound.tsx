import { Link } from 'react-router';
import { PageHead } from '../components/PageHead';

export function NotFoundPage() {
  return (
    <>
      <PageHead title="Page not found" />
      <div className="panel">
        <p>
          There's nothing at this address. <Link to="/">Go to the dashboard</Link>.
        </p>
      </div>
    </>
  );
}
