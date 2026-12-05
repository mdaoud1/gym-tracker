// Geometry for dragging a list item to a new place. Pure: positions are measured once when the drag
// starts (in the scroll container's content coordinates) and the item's live offset is passed in.

/**
 * Where the dragged item would land: the number of other items whose middle is above the dragged
 * item's middle. `middles` are every item's middle when the drag started, in list order.
 */
export function dropIndex(middles: readonly number[], draggedIndex: number, draggedMiddle: number): number {
  let index = 0
  middles.forEach((middle, i) => {
    if (i !== draggedIndex && middle < draggedMiddle) index += 1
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
