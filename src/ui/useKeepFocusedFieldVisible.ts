import { useEffect } from 'react'
import { shouldRevealField } from './keyboardCover.ts'

function isTextField(el: Element | null): el is HTMLElement {
  if (el instanceof HTMLTextAreaElement) return true
  if (!(el instanceof HTMLInputElement)) return false
  return !['checkbox', 'radio', 'button', 'submit', 'range', 'color', 'file'].includes(el.type)
}

/**
 * App-wide: when the iOS keyboard opens (or resizes) over the focused text field, scroll it into view.
 * Skipped while pinch-zoomed. The shell is pinned to the screen, so iOS's own page scroll can't reveal fields in a tab's scroll area.
 */
export function useKeepFocusedFieldVisible() {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return

    function reveal() {
      const field = document.activeElement
      if (!isTextField(field) || !viewport) return
      if (shouldRevealField(field.getBoundingClientRect(), viewport)) {
        field.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }
    }

    // The keyboard animates in after focus; the viewport resize is the reliable signal it has landed.
    let timer: number | undefined
    function revealSoon() {
      window.clearTimeout(timer)
      timer = window.setTimeout(reveal, 50)
    }

    viewport.addEventListener('resize', revealSoon)
    document.addEventListener('focusin', revealSoon)
    return () => {
      window.clearTimeout(timer)
      viewport.removeEventListener('resize', revealSoon)
      document.removeEventListener('focusin', revealSoon)
    }
  }, [])
}
