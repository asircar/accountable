// The pipeline board (PIPE-1 to PIPE-8): one column per stage, cards moved with
// the mouse or the keyboard. The board and its totals change as soon as a card is
// dropped; the server's reply then wins, and a refused move puts the card back.

import {
  closestCenter,
  closestCorners,
  DndContext,
  DragOverlay,
  getFirstCollision,
  KeyboardCode,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DroppableContainer,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { errorMessage } from '../../api/client';
import { useMoveDeal } from '../../api/pipeline';
import type { Pipeline, PipelineCard } from '../../api/types';
import { boardTotals, columnsFrom, findCard, flatten, moveCard, neighbours, type Columns } from '../../lib/board';
import { STAGES, type Stage } from '../../lib/stages';
import { useToast } from '../Toast';
import {
  cancelled,
  cardId,
  dropped,
  INSTRUCTIONS,
  movedTo,
  parseCardId,
  parseColumnId,
  pickedUp,
  placeOf,
} from './announcements';
import { Column } from './Column';
import { CardView } from './DealCard';

const ARROWS: string[] = [KeyboardCode.Down, KeyboardCode.Right, KeyboardCode.Up, KeyboardCode.Left];

/**
 * Where the arrow keys move a picked-up card: up and down to the card above or
 * below, left and right to the nearest card in the next column, or to an empty
 * column. Based on dnd-kit's own example for several lists.
 */
const coordinateGetter: KeyboardCoordinateGetter = (event, { context: { active, droppableRects, droppableContainers, collisionRect, over } }) => {
  if (!ARROWS.includes(event.code)) return undefined;
  event.preventDefault();
  if (!active || !collisionRect) return undefined;
  const candidates: DroppableContainer[] = [];
  droppableContainers.getEnabled().forEach((entry) => {
    if (!entry || entry.disabled) return;
    const rect = droppableRects.get(entry.id);
    if (!rect) return;
    const data = entry.data.current as { type?: string; children?: string[] } | undefined;
    // A column with cards in it is reached through its cards.
    if (data?.type === 'container' && (data.children?.length ?? 0) > 0) return;
    switch (event.code) {
      case KeyboardCode.Down:
        if (collisionRect.top < rect.top && Math.abs(collisionRect.left - rect.left) < rect.width / 2) candidates.push(entry);
        break;
      case KeyboardCode.Up:
        if (collisionRect.top > rect.top && Math.abs(collisionRect.left - rect.left) < rect.width / 2) candidates.push(entry);
        break;
      case KeyboardCode.Left:
        if (collisionRect.left >= rect.left + rect.width) candidates.push(entry);
        break;
      case KeyboardCode.Right:
        if (collisionRect.left + collisionRect.width <= rect.left) candidates.push(entry);
        break;
    }
  });
  const collisions = closestCorners({
    active,
    collisionRect,
    droppableRects,
    droppableContainers: candidates,
    pointerCoordinates: null,
  });
  let closest = getFirstCollision(collisions, 'id');
  if (closest === over?.id && collisions.length > 1) closest = collisions[1].id;
  if (closest == null) return undefined;
  const target = droppableContainers.get(closest);
  const rect = target?.rect.current;
  if (!target || !rect) return undefined;
  if ((target.data.current as { type?: string } | undefined)?.type === 'container') return { x: rect.left + 12, y: rect.top + 12 };
  return { x: rect.left, y: rect.top };
};

export function Board({ pipeline, onAdd }: { pipeline: Pipeline; onAdd: (stage: Stage) => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const move = useMoveDeal();
  const serverColumns = useMemo(() => columnsFrom(pipeline.items), [pipeline.items]);
  const [dragColumns, setDragColumns] = useState<Columns | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [origin, setOrigin] = useState<{ stage: Stage; index: number } | null>(null);
  const columns = dragColumns ?? serverColumns;
  const columnsRef = useRef(columns);
  columnsRef.current = columns;
  const lastOver = useRef<UniqueIdentifier | null>(null);
  const justDragged = useRef(false);
  const totals = useMemo(() => boardTotals(columns), [columns]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter,
      keyboardCodes: { start: [KeyboardCode.Space], cancel: [KeyboardCode.Esc], end: [KeyboardCode.Space, KeyboardCode.Enter] },
    }),
  );

  const nameOf = (id: UniqueIdentifier) => {
    const deal = parseCardId(id);
    const at = deal === null ? null : findCard(columnsRef.current, deal);
    return at ? columnsRef.current[at.stage][at.index].name : 'the deal';
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      const id = parseCardId(active.id);
      const place = id === null ? null : placeOf(columnsRef.current, id, null);
      return place ? pickedUp(nameOf(active.id), place) : undefined;
    },
    onDragOver: ({ active, over }) => {
      // Picking a card up puts it over itself; "Picked up" has already said where it is.
      if (!over || over.id === active.id) return undefined;
      const id = parseCardId(active.id);
      const place = id === null ? null : placeOf(columnsRef.current, id, String(over.id));
      return place ? movedTo(nameOf(active.id), place) : undefined;
    },
    onDragEnd: ({ active, over }) => {
      const id = parseCardId(active.id);
      const place = id === null ? null : placeOf(columnsRef.current, id, over ? String(over.id) : null);
      return place ? dropped(nameOf(active.id), place) : undefined;
    },
    onDragCancel: ({ active }) => {
      const id = parseCardId(active.id);
      const place = id === null ? null : placeOf(serverColumns, id, null);
      return place ? cancelled(nameOf(active.id), place) : undefined;
    },
  };

  /** Finds the card or empty column under the pointer, preferring cards. */
  const collisionDetection: CollisionDetection = useCallback((args) => {
    const pointer = pointerWithin(args);
    const hits = pointer.length > 0 ? pointer : rectIntersection(args);
    let overId = getFirstCollision(hits, 'id');
    if (overId != null) {
      const stage = parseColumnId(overId);
      if (stage && columnsRef.current[stage].length > 0) {
        const inColumn = new Set(columnsRef.current[stage].map((c) => cardId(c.id)));
        overId =
          closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((c) => inColumn.has(String(c.id))) })[0]?.id ??
          overId;
      }
      lastOver.current = overId;
      return [{ id: overId }];
    }
    return lastOver.current ? [{ id: lastOver.current }] : [];
  }, []);

  const stageOfTarget = (id: UniqueIdentifier | undefined): Stage | null => {
    if (id === undefined) return null;
    const column = parseColumnId(id);
    if (column) return column;
    const deal = parseCardId(id);
    return deal === null ? null : (findCard(columnsRef.current, deal)?.stage ?? null);
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    const id = parseCardId(active.id);
    if (id === null) return;
    setActiveId(id);
    setOrigin(findCard(serverColumns, id));
    setDragColumns(serverColumns);
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    const id = parseCardId(active.id);
    const toStage = stageOfTarget(over?.id);
    const current = id === null ? null : findCard(columnsRef.current, id);
    if (id === null || !toStage || !current || current.stage === toStage) return;
    const target = columnsRef.current[toStage];
    const overDeal = parseCardId(over?.id);
    let index = target.length;
    if (overDeal !== null) {
      const overIndex = target.findIndex((c) => c.id === overDeal);
      const below =
        over && active.rect.current.translated && active.rect.current.translated.top > over.rect.top + over.rect.height / 2;
      index = overIndex + (below ? 1 : 0);
    }
    const next = moveCard(columnsRef.current, id, toStage, index, pipeline.today);
    columnsRef.current = next;
    setDragColumns(next);
  };

  const refocus = (id: number, activatorEvent: Event | null) => {
    // Only after a keyboard move: a mouse user's focus stays where it was.
    if (activatorEvent && 'pointerType' in activatorEvent) return;
    const focus = () => document.querySelector<HTMLElement>(`article[data-deal-id="${id}"]`)?.focus();
    window.setTimeout(focus, 0);
    window.setTimeout(focus, 250);
  };

  const finish = () => {
    setActiveId(null);
    setOrigin(null);
    lastOver.current = null;
    justDragged.current = true;
    window.setTimeout(() => (justDragged.current = false), 0);
  };

  const onDragEnd = ({ active, over, activatorEvent }: DragEndEvent) => {
    const id = parseCardId(active.id);
    // The card is drawn again in its new column, so focus goes back to it there.
    if (id !== null) refocus(id, activatorEvent);
    let next = columnsRef.current;
    if (id !== null && over) {
      const at = findCard(next, id);
      const overDeal = parseCardId(over.id);
      if (at && overDeal !== null && overDeal !== id) {
        const overIndex = next[at.stage].findIndex((c) => c.id === overDeal);
        if (overIndex >= 0) next = { ...next, [at.stage]: arrayMove(next[at.stage], at.index, overIndex) };
      }
    }
    const before = id === null ? null : findCard(serverColumns, id);
    const after = id === null ? null : findCard(next, id);
    finish();
    if (id === null || !before || !after || (before.stage === after.stage && before.index === after.index)) {
      setDragColumns(null);
      return;
    }
    const place = neighbours(next, id)!;
    const card = next[after.stage][after.index];
    setDragColumns(null);
    move.mutate(
      { id, ...place, optimistic: flatten(next) },
      {
        onSuccess: (saved) => {
          if (saved.became_customer) toast(`${saved.name} won. ${saved.became_customer.name} is now a customer.`);
        },
        onError: (error) => toast(`${card.name} couldn't be moved, so it went back. ${errorMessage(error)}`, 'error'),
      },
    );
  };

  const onDragCancel = ({ active, activatorEvent }: { active: { id: UniqueIdentifier }; activatorEvent: Event | null }) => {
    finish();
    setDragColumns(null);
    const id = parseCardId(active.id);
    if (id !== null) refocus(id, activatorEvent);
  };

  const open = useCallback(
    (id: number) => {
      if (justDragged.current) return;
      navigate(`/deals/${id}`);
    },
    [navigate],
  );

  const activeCard = activeId === null ? null : (() => {
    const at = findCard(columns, activeId);
    return at ? columns[at.stage][at.index] : null;
  })();
  const ghostFor = (stage: Stage): { card: PipelineCard; index: number } | null => {
    if (!activeCard || !origin || origin.stage !== stage) return null;
    const current = findCard(columns, activeCard.id);
    if (!current || current.stage === stage) return null;
    return { card: serverColumns[origin.stage][origin.index] ?? activeCard, index: origin.index };
  };

  return (
    <>
      <section className="band" aria-label="Board totals">
        <div>
          <div className="label">Open pipeline</div>
          <div className="value" data-testid="board-value">
            {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(totals.valueCents / 100)}
          </div>
        </div>
        <div>
          <div className="label">Expected revenue</div>
          <div className="value" data-testid="board-expected">
            {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(totals.expectedCents / 100)}
          </div>
        </div>
        <div>
          <div className="label">Open deals</div>
          <div className="value" data-testid="board-count">
            {totals.count}
          </div>
        </div>
        <div>
          <div className="label">Running late</div>
          <div className="value late" data-testid="board-late">
            {totals.late}
          </div>
        </div>
        <p className="hint" id="board-hint">
          Drag a card to change its stage or its place. With the keyboard, pick it up with Space.
        </p>
      </section>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
        accessibility={{ announcements, screenReaderInstructions: { draggable: INSTRUCTIONS } }}
      >
        <div className="board">
          {STAGES.map((s) => (
            <Column
              key={s.key}
              stage={s.key}
              cards={columns[s.key]}
              totals={totals.columns[s.key]}
              activeId={activeId}
              ghost={ghostFor(s.key)}
              onOpen={open}
              onAdd={onAdd}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={{ duration: 180, easing: 'ease-out' }}>
          {activeCard ? (
            <div className={activeCard.is_late ? 'card dragging is-late' : 'card dragging'}>
              <CardView card={activeCard} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </>
  );
}
