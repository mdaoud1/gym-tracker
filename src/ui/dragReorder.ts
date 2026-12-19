// Geometry for dragging a list item to a new place. Pure: positions are measured once when the drag
// starts (in the scroll container's content coordinates) and the item's live offset is passed in.

/** An item's vertical extent when the drag started. */
export type Span = { top: number; bottom: number }

/**
 * Where the dragged item would land, given how far it has moved (`offset`, px, negative = up). It
 * passes a neighbour as soon as its leading edge crosses that neighbour's near edge by more than
 * `threshold`: moving up, its top edge goes above the item's bottom; moving down, its bottom edge goes
 * below the item's top. The threshold keeps a little finger drift at pick-up from reordering.
 */
export function dropIndex(spans: readonly Span[], draggedIndex: number, offset: number, threshold = 0): number {
  const dragged = spans[draggedIndex]
  if (!dragged) return draggedIndex
  const top = dragged.top + offset
  const bottom = dragged.bottom + offset
  let index = draggedIndex
  spans.forEach((span, i) => {
    if (i > draggedIndex && bottom > span.top + threshold) index += 1
    if (i < draggedIndex && top < span.bottom - threshold) index -= 1
  })
  return index
}

/**
 * How far another item slides to make room while the dragged item hovers over `to`: up by the dragged
 * item's size (height plus gap) if it sits between the old and new place below, down if above, else 0.
 */
export function makeRoomShift(index: number, from: number, to: number, draggedSize: number): number {
  if (from < to && index > from && index <= to) return -draggedSize
  if (to < from && index >= to && index < from) return draggedSize
  return 0
}
