import { useDashboard } from '../api/dashboard';
import { FollowUps } from '../components/dashboard/FollowUps';
import { Funnel } from '../components/dashboard/Funnel';
import { HeroPanel } from '../components/dashboard/HeroPanel';
import { PipelineBar } from '../components/dashboard/PipelineBar';
import { RecentActivity } from '../components/dashboard/RecentActivity';
import { WonChart } from '../components/dashboard/WonChart';
import { Icon } from '../components/Icon';
import { PageHead } from '../components/PageHead';
import { useRecordEditors } from '../components/RecordEditors';
import { formatLongDate } from '../lib/format';

export function DashboardPage() {
  const dashboard = useDashboard();
  const editors = useRecordEditors();
  const data = dashboard.data;
  return (
    <>
      <PageHead
        title="Dashboard"
        sub={data ? formatLongDate(data.today) : ' '}
        actions={
          <button type="button" className="btn primary" onClick={() => editors.addDeal()}>
            <Icon name="plus" size={16} />
            Add deal
          </button>
        }
      />
      {dashboard.isError ? (
        <p className="form-error" role="alert">
          The dashboard couldn't be loaded. Check that npm run dev is still running, then refresh the page.
        </p>
      ) : null}
      {data ? (
        <>
          <HeroPanel data={data} />
          <PipelineBar data={data} />
          <div className="grid cols-2">
            <WonChart data={data} />
            <Funnel data={data} />
          </div>
          <div className="grid cols-2">
            <FollowUps data={data} />
            <RecentActivity data={data} />
          </div>
        </>
      ) : dashboard.isLoading ? (
        <p className="loading-line">Loading the dashboard…</p>
      ) : null}
      {editors.dialogs}
    </>
  );
}
