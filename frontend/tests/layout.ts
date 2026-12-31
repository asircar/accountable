// jsdom doesn't lay pages out, so every element is 0 by 0 at the top left. These
// stand in for the sizes and places that Recharts and dnd-kit work from.

const CHART = { width: 800, height: 300 };
const COLUMN = { width: 240, height: 1000 };
const CARD = { width: 220, height: 100 };
const CARDS_TOP = 100;
const GAP = 20;

/** Tells whatever watches an element that it's the size of a chart. Recharts draws nothing until it knows. */
class ChartSizeObserver implements ResizeObserver {
  constructor(private callback: ResizeObserverCallback) {}
  observe(target: Element) {
    const contentRect = new DOMRect(0, 0, CHART.width, CHART.height);
    const size = [{ inlineSize: CHART.width, blockSize: CHART.height }];
    this.callback(
      [{ target, contentRect, borderBoxSize: size, contentBoxSize: size, devicePixelContentBoxSize: size }],
      this,
    );
  }
  unobserve() {}
  disconnect() {}
}

/** Where an element of the pipeline board would be: columns side by side, each with its cards in a stack. */
function placeOnBoard(element: Element): DOMRect | null {
  const column = element.closest('[data-stage]');
  if (column) {
    const x = indexAmong('[data-stage]', column, document) * (COLUMN.width + GAP);
    const card = element.closest('[data-deal-id]');
    if (!card) return new DOMRect(x, 0, COLUMN.width, COLUMN.height);
    const y = CARDS_TOP + indexAmong('[data-deal-id]', card, column) * (CARD.height + GAP);
    return new DOMRect(x, y, CARD.width, CARD.height);
  }
  // dnd-kit gives the copy that follows the pointer its place in its style.
  const overlay = element.closest('.card.dragging')?.parentElement;
  if (!overlay) return null;
  const { left, top, width, height } = overlay.style;
  return new DOMRect(parseFloat(left), parseFloat(top), parseFloat(width), parseFloat(height));
}

function indexAmong(selector: string, element: Element, within: ParentNode): number {
  return [...within.querySelectorAll(selector)].indexOf(element);
}

export function standInForLayout() {
  globalThis.ResizeObserver = ChartSizeObserver;
  const measured = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    return placeOnBoard(this) ?? measured.call(this);
  };
}
