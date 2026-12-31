// Where the arrow keys move a picked-up card (PIPE-4): up and down to the card
// above or below, left and right to the nearest card in the next column, or to an
// empty column. Based on dnd-kit's own example for several lists.

import {
  closestCorners,
  KeyboardCode,
  type Active,
  type ClientRect,
  type DroppableContainer,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from '@dnd-kit/core';

type Corner = { x: number; y: number };
type LiesThatWay = (place: ClientRect, card: ClientRect) => boolean;

const COLUMN_PADDING = 12;

function isInSameColumn(place: ClientRect, card: ClientRect): boolean {
  return Math.abs(card.left - place.left) < place.width / 2;
}

const ARROWS: Partial<Record<string, LiesThatWay>> = {
  [KeyboardCode.Down]: (place, card) => card.top < place.top && isInSameColumn(place, card),
  [KeyboardCode.Up]: (place, card) => card.top > place.top && isInSameColumn(place, card),
  [KeyboardCode.Left]: (place, card) => card.left >= place.left + place.width,
  [KeyboardCode.Right]: (place, card) => card.left + card.width <= place.left,
};

function isColumn(place: DroppableContainer): boolean {
  return place.data.current?.type === 'container';
}

/** A column with cards in it is reached through its cards. */
function isColumnWithCards(place: DroppableContainer): boolean {
  return isColumn(place) && place.data.current?.children.length > 0;
}

/** A drag as it stands when a key is pressed. */
export interface CardInHand {
  active: Active;
  /** Where the card is on the screen. */
  rect: ClientRect;
  overId: UniqueIdentifier | undefined;
  /** The cards and columns it can go to, and where they are on the screen. */
  places: DroppableContainer[];
  placeRects: Map<UniqueIdentifier, ClientRect>;
}

/** The top left corner of the place an arrow key moves the card to, or undefined when there's nowhere to go. */
export function cornerAfterArrow(key: string, card: CardInHand): Corner | undefined {
  const liesThatWay = ARROWS[key];
  if (!liesThatWay) return undefined;
  const candidates = card.places.filter((place) => {
    const rect = card.placeRects.get(place.id);
    return rect !== undefined && !isColumnWithCards(place) && liesThatWay(rect, card.rect);
  });
  const nearestFirst = closestCorners({
    active: card.active,
    collisionRect: card.rect,
    droppableRects: card.placeRects,
    droppableContainers: candidates,
    pointerCoordinates: null,
  });
  // The place it's already over is no move, unless it's the only one that way.
  const nearest = nearestFirst.find(({ id }) => id !== card.overId) ?? nearestFirst[0];
  const place = candidates.find(({ id }) => id === nearest?.id);
  const rect = place && card.placeRects.get(place.id);
  if (!rect) return undefined;
  const padding = isColumn(place) ? COLUMN_PADDING : 0;
  return { x: rect.left + padding, y: rect.top + padding };
}

export const coordinateGetter: KeyboardCoordinateGetter = (event, { context }) => {
  if (!ARROWS[event.code]) return undefined;
  event.preventDefault();
  const { active, collisionRect, droppableContainers, droppableRects, over } = context;
  if (!active || !collisionRect) return undefined;
  return cornerAfterArrow(event.code, {
    active,
    rect: collisionRect,
    overId: over?.id,
    places: droppableContainers.getEnabled(),
    placeRects: droppableRects,
  });
};
