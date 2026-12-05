/** Gap kept between a focused field and the keyboard edge (or top of the screen), in CSS px. */
const MARGIN = 8

/**
 * Whether a field (its layout-viewport rect) sits even partly outside the visible part of the screen,
 * as iOS reports it in `visualViewport` while the keyboard is up.
 */
export function isOutsideVisibleArea(
  field: { top: number; bottom: number },
  visible: { offsetTop: number; height: number },
): boolean {
  return field.top < visible.offsetTop + MARGIN || field.bottom > visible.offsetTop + visible.height - MARGIN
}

/**
 * Whether to scroll the focused field into view: it's outside the visible area and the page isn't
 * pinch-zoomed (`scale` 1), so a zoomed-in user's view isn't yanked away from where they're looking.
 */
export function shouldRevealField(
  field: { top: number; bottom: number },
  visible: { offsetTop: number; height: number; scale: number },
): boolean {
  return visible.scale === 1 && isOutsideVisibleArea(field, visible)
}
