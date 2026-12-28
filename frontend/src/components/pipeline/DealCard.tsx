// A deal on the board (PIPE-2): name, organization, value, probability with a thin
// meter in the stage colour, close date and the main contact's initials.

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { memo, type KeyboardEvent } from 'react';
import type { PipelineCard } from '../../api/types';
import { formatDate, formatMoney, formatPercent, initials } from '../../lib/format';
import { stageOf } from '../../lib/stages';
import { LatePill } from '../LatePill';
import { cardId } from './announcements';

/** How a card looks, whether it's on the board or being dragged. */
export const CardView = memo(function CardView({ card }: { card: PipelineCard }) {
  const stage = stageOf(card.stage);
  return (
    <>
      <div className="card-name">{card.name}</div>
      <div className="card-org">{card.organization_name ?? 'No organization'}</div>
      <div className="card-row">
        <span className="card-value">{formatMoney(card.value_cents)}</span>
        <span className="card-prob">{formatPercent(card.probability)}</span>
      </div>
      <div className="meter" style={{ background: stage.tint }} aria-hidden="true">
        <i style={{ width: `${card.probability}%`, background: stage.color }} />
      </div>
      <div className="card-foot">
        {card.is_late ? <LatePill /> : null}
        <span className="card-date">{formatDate(card.close_date)}</span>
        {card.main_contact_name ? (
          <span className="avatar" title={card.main_contact_name} aria-hidden="true">
            {initials(card.main_contact_name)}
          </span>
        ) : (
          <span />
        )}
      </div>
      {card.main_contact_name ? <span className="visually-hidden">Main contact: {card.main_contact_name}</span> : null}
    </>
  );
});

export const DealCard = memo(function DealCard({
  card,
  onOpen,
  isPlaceholder,
}: {
  card: PipelineCard;
  onOpen: (id: number) => void;
  isPlaceholder: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: cardId(card.id),
    data: { type: 'card', stage: card.stage },
    attributes: { roleDescription: 'draggable deal' },
  });
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    // Enter opens the deal; Space picks the card up (PIPE-2, PIPE-4).
    if (event.key === 'Enter' && !isPlaceholder) {
      event.preventDefault();
      onOpen(card.id);
      return;
    }
    listeners?.onKeyDown?.(event);
  };
  const className = ['card', card.is_late ? 'is-late' : '', isPlaceholder ? 'is-placeholder' : '']
    .filter(Boolean)
    .join(' ');
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={className}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onClick={() => onOpen(card.id)}
      data-deal-id={card.id}
    >
      <CardView card={card} />
    </div>
  );
});

/** The faded copy left at a card's old place while it's dragged to another column. */
export function GhostCard({ card }: { card: PipelineCard }) {
  return (
    <div className="card ghost" aria-hidden="true">
      <CardView card={card} />
    </div>
  );
}
