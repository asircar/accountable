import { usePipeline } from '../api/pipeline';
import { Icon } from '../components/Icon';
import { PageHead } from '../components/PageHead';
import { Board } from '../components/pipeline/Board';
import { useRecordEditors } from '../components/RecordEditors';

export function PipelinePage() {
  const pipeline = usePipeline();
  const editors = useRecordEditors();
  return (
    <>
      <PageHead
        title="Pipeline"
        className="board-head"
        actions={
          <button type="button" className="btn primary" onClick={() => editors.addDeal({ stage: 'new' })}>
            <Icon name="plus" size={16} />
            Add deal
          </button>
        }
      />
      {pipeline.data ? (
        <Board pipeline={pipeline.data} onAdd={(stage) => editors.addDeal({ stage })} />
      ) : pipeline.isError ? (
        <p className="form-error" role="alert">
          The board couldn't be loaded. Check that npm run dev is still running, then refresh the page.
        </p>
      ) : (
        <p className="loading-line">Loading the board…</p>
      )}
      {editors.dialogs}
    </>
  );
}
