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
