// A contact's or deal's timeline, newest first (ACT-4), with the form to log an
// activity at the top. Follow-ups can be marked done and not done here (ACT-6).

import { useState } from 'react';
import { Button, Checkbox, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components';
import { Link } from 'react-router';
import { useDeleteActivity, useTimeline, useUpdateActivity, type TimelineOwner } from '../api/activities';
import { errorMessage } from '../api/client';
import type { TimelineEntry } from '../api/types';
import { formatDate, formatDateTime } from '../lib/format';
import { ActivityForm, KINDS } from './ActivityForm';
import { ConfirmDelete, type DeleteTarget } from './ConfirmDelete';
import { Icon } from './Icon';
import { RecordDialog } from './RecordDialog';
import { StageBadge } from './StageBadge';
import { useToast } from './Toast';

export function kindName(kind: TimelineEntry['kind']): string {
  return kind === 'stage_change' ? 'Stage change' : (KINDS.find((k) => k.key === kind)?.name ?? kind);
}

export function Timeline({ owner }: { owner: TimelineOwner }) {
  const timeline = useTimeline(owner);
  const update = useUpdateActivity();
  const remove = useDeleteActivity();
  const toast = useToast();
  const [editing, setEditing] = useState<TimelineEntry | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const entries = timeline.data?.pages.flatMap((p) => p.items) ?? [];

  const toggleDone = async (entry: TimelineEntry, done: boolean) => {
    try {
      await update.mutateAsync({ id: entry.id, values: { follow_up_done: done } });
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  };

  return (
    <section className="panel" aria-labelledby={`timeline-${owner.kind}-${owner.id}`}>
      <div className="panel-head">
        <div>
          <h2 id={`timeline-${owner.kind}-${owner.id}`}>Timeline</h2>
          <p className="sub">
            {owner.kind === 'contact'
              ? 'Their activities, and those of the deals they are the main contact for'
              : 'Activities and stage changes, newest first'}
          </p>
        </div>
      </div>
      <ActivityForm owner={owner} onSaved={() => toast('Activity logged.')} />
      {timeline.isLoading ? <p className="loading-line">Loading the timeline…</p> : null}
      {timeline.isError ? (
        <p className="form-error" role="alert">
          The timeline couldn't be loaded. Refresh the page to try again.
        </p>
      ) : null}
      {timeline.isSuccess && entries.length === 0 ? (
        <p className="loading-line">Nothing has happened here yet.</p>
      ) : null}
      <ol className="timeline" aria-label="Timeline entries">
        {entries.map((entry) => (
          <Entry
            key={entry.id}
            entry={entry}
            showDeal={owner.kind === 'contact' && entry.deal_id !== null}
            onToggle={(done) => toggleDone(entry, done)}
            onEdit={() => setEditing(entry)}
            onDelete={() => setDeleting({ kind: 'activity', id: entry.id, name: kindName(entry.kind).toLowerCase() })}
          />
        ))}
      </ol>
      {timeline.hasNextPage ? (
        <button
          type="button"
          className="btn quiet show-more"
          disabled={timeline.isFetchingNextPage}
          onClick={() => timeline.fetchNextPage()}
        >
          {timeline.isFetchingNextPage ? 'Loading…' : 'Show more'}
        </button>
      ) : null}

      <RecordDialog
        title={`Edit ${editing ? kindName(editing.kind).toLowerCase() : 'activity'}`}
        isOpen={editing !== null}
        onClose={() => setEditing(null)}
      >
        {editing ? (
          <ActivityForm
            owner={owner}
            activity={editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              toast('Activity saved.');
            }}
          />
        ) : null}
      </RecordDialog>
      <ConfirmDelete
        target={deleting}
        onClose={() => setDeleting(null)}
        onConfirm={async (target) => {
          await remove.mutateAsync(target.id);
          toast('Activity deleted.');
        }}
      />
    </section>
  );
}

export function Entry({
  entry,
  showDeal,
  onToggle,
  onEdit,
  onDelete,
}: {
  entry: TimelineEntry;
  showDeal: boolean;
  onToggle: (done: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const isStage = entry.kind === 'stage_change';
  const dealLink = showDeal ? (
    <span className="on">
      On deal: <Link to={`/deals/${entry.deal_id}`}>{entry.deal_name}</Link>
    </span>
  ) : null;
  return (
    <li className="entry">
      <span className="entry-icon" aria-hidden="true">
        <Icon name={isStage ? 'stage' : (entry.kind as 'note' | 'call' | 'email')} size={15} />
      </span>
      <div>
        {isStage && entry.from_stage && entry.to_stage ? (
          <div className="entry-title">
            Moved from <StageBadge stage={entry.from_stage} chip /> to <StageBadge stage={entry.to_stage} chip />
          </div>
        ) : (
          <>
            <div className="entry-title">
              <b>{kindName(entry.kind)}</b>
            </div>
            <div className="entry-text">{entry.description}</div>
          </>
        )}
        <div className="entry-meta">
          <time dateTime={entry.occurred_at}>{formatDateTime(entry.occurred_at)}</time>
          {dealLink}
        </div>
        {entry.follow_up_date ? (
          <div className={entry.follow_up_state === 'overdue' ? 'follow-up overdue' : 'follow-up'}>
            <Checkbox className="checkbox" isSelected={entry.follow_up_done} onChange={onToggle}>
              <span className="box" aria-hidden="true">
                <Icon name="check" size={12} />
              </span>
              <span className="visually-hidden">Follow-up done: {entry.description}</span>
            </Checkbox>
            <span>
              Follow up by <span className="mono">{formatDate(entry.follow_up_date)}</span>
              {entry.follow_up_state === 'overdue' ? <b className="overdue-text"> Overdue</b> : null}
              {entry.follow_up_state === 'today' ? <b> Today</b> : null}
              {entry.follow_up_done ? <span className="muted"> Done</span> : null}
            </span>
          </div>
        ) : null}
      </div>
      {isStage ? (
        <span />
      ) : (
        <MenuTrigger>
          <Button className="icon-btn" aria-label={`Actions for this ${kindName(entry.kind).toLowerCase()}`}>
            <Icon name="more" size={18} />
          </Button>
          <Popover className="popover" placement="bottom end">
            <Menu className="menu">
              <MenuItem className="menu-item" onAction={onEdit}>
                Edit
              </MenuItem>
              <MenuItem className="menu-item danger" onAction={onDelete}>
                Delete
              </MenuItem>
            </Menu>
          </Popover>
        </MenuTrigger>
      )}
    </li>
  );
}
