// One stage's column: its dot, name, count, totals and add button, and its cards,
// which scroll on their own when there are many.

import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { memo } from 'react';
import type { PipelineCard } from '../../api/types';
import type { ColumnTotals } from '../../lib/board';
import { formatMoney } from '../../lib/format';
import { stageOf, type Stage } from '../../lib/stages';
import { Icon } from '../Icon';
import { cardId, columnId } from './announcements';
import { DealCard, GhostCard } from './DealCard';

export const Column = memo(function Column({
  stage,
  cards,
  totals,
  activeId,
  ghost,
  onOpen,
  onAdd,
}: {
  stage: Stage;
  cards: PipelineCard[];
  totals: ColumnTotals;
  activeId: number | null;
  ghost: { card: PipelineCard; index: number } | null;
  onOpen: (id: number) => void;
  onAdd: (stage: Stage) => void;
}) {
  const info = stageOf(stage);
  const ids = cards.map((c) => cardId(c.id));
  const { setNodeRef } = useDroppable({ id: columnId(stage), data: { type: 'container', children: ids } });
  const items = cards.map((card) => (
    <DealCard key={card.id} card={card} onOpen={onOpen} isPlaceholder={card.id === activeId} />
  ));
  if (ghost) items.splice(Math.min(ghost.index, items.length), 0, <GhostCard key="ghost" card={ghost.card} />);
  return (
    <section
      className={info.open ? 'column' : 'column closed'}
      aria-labelledby={`column-${stage}-title`}
      data-stage={stage}
    >
      <div className="col-head">
        <div className="col-title">
          <i className="dot" style={{ background: info.color }} aria-hidden="true" />
          <h2 id={`column-${stage}-title`}>{info.name}</h2>
          <span className="count" aria-label={`${totals.count} ${totals.count === 1 ? 'deal' : 'deals'}`}>
            {totals.count}
          </span>
          <button type="button" className="add" aria-label={`Add a deal at ${info.name}`} onClick={() => onAdd(stage)}>
            <Icon name="plus" size={15} />
          </button>
        </div>
        <div className="col-figs">
          <b>{formatMoney(totals.valueCents)}</b>
          <span>{info.open ? `${formatMoney(totals.expectedCents)} expected` : 'Last 30 days'}</span>
        </div>
      </div>
      <SortableContext id={columnId(stage)} items={ids} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="cards" data-testid={`cards-${stage}`}>
          {items}
          {cards.length === 0 && !ghost ? <p className="column-empty">No deals</p> : null}
        </div>
      </SortableContext>
    </section>
  );
});
