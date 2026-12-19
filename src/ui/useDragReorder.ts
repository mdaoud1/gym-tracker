// Press-and-hold, then slide, to reorder a list's items. Built on pointer events (no dependency): a
// hold of HOLD_MS without moving picks the item up; moving first is a scroll and cancels the hold. While
// an item is held, page scrolling is blocked and the scroll container auto-scrolls near its edges.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { dropIndex, makeRoomShift, type Span } from './dragReorder.ts'

const HOLD_MS = 350
/** Moving this far (px) before the hold completes means the user is scrolling. */
const SLOP_PX = 8
/** Distance (px) from the scroll container's top and bottom where auto-scroll kicks in. */
const EDGE_TOP_PX = 140
const EDGE_BOTTOM_PX = 90
/** How far (px) the held item's leading edge must cross a neighbour's edge to swap with it. */
const SWAP_PX = 0

type Drag = { from: number; to: number; offset: number; size: number }

/** Props to spread on the element the user presses and holds. */
export type DragHandleProps = {
  onPointerDown: (event: ReactPointerEvent) => void
  onContextMenu: (event: { preventDefault: () => void }) => void
  /** Swallows the click that follows a drop, so dropping an item doesn't also tap it. */
  onClickCapture: (event: { preventDefault: () => void; stopPropagation: () => void }) => void
}

export function useDragReorder<T extends HTMLElement>(onMove: (from: number, to: number) => void) {
  const listRef = useRef<T>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragging = useRef(false)
  const cancelCurrent = useRef<(() => void) | null>(null)
  // Until when (ms since epoch) a click is the tail of a drag rather than a tap.
  const suppressClickUntil = useRef(0)
  const onMoveRef = useRef(onMove)
  onMoveRef.current = onMove

  useEffect(() => {
    // iOS only honours preventDefault from a non-passive touchmove listener; block scrolling while held.
    const block = (event: TouchEvent) => {
      if (dragging.current) event.preventDefault()
    }
    document.addEventListener('touchmove', block, { passive: false })
    return () => {
      document.removeEventListener('touchmove', block)
      cancelCurrent.current?.()
    }
  }, [])

  function handleProps(index: number): DragHandleProps {
    return {
      onContextMenu: (event) => event.preventDefault(),
      onClickCapture: (event) => {
        if (Date.now() < suppressClickUntil.current) {
          event.preventDefault()
          event.stopPropagation()
        }
      },
      onPointerDown: (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return
        if ((event.target as HTMLElement).closest('button, input, select, textarea, a')) return
        cancelCurrent.current?.()
        start(index, event.pointerId, event.clientX, event.clientY)
      },
    }
  }

  function start(index: number, pointerId: number, startX: number, startY: number) {
    let lastY = startY
    let measured: { spans: Span[]; size: number; startContentY: number; scroller: HTMLElement } | null = null
    let current: Drag | null = null
    let frame = 0
    const timer = window.setTimeout(pickUp, HOLD_MS)

    function pickUp() {
      const list = listRef.current
      if (!list) return end(false)
      const scroller = scrollParent(list)
      const rects = [...list.children].map((child) => child.getBoundingClientRect())
      const draggedRect = rects[index]
      if (!draggedRect) return end(false)
      const gap = rects.length > 1 && rects[0] && rects[1] ? rects[1].top - rects[0].bottom : 0
      measured = {
        spans: rects.map((rect) => ({ top: rect.top + scroller.scrollTop, bottom: rect.bottom + scroller.scrollTop })),
        size: draggedRect.height + gap,
        startContentY: startY + scroller.scrollTop,
        scroller,
      }
      dragging.current = true
      navigator.vibrate?.(10)
      update()
      frame = requestAnimationFrame(autoScroll)
    }

    function update() {
      if (!measured) return
      const offset = lastY + measured.scroller.scrollTop - measured.startContentY
      current = { from: index, to: dropIndex(measured.spans, index, offset, SWAP_PX), offset, size: measured.size }
      setDrag(current)
    }

    function autoScroll() {
      if (!measured) return
      const { top, bottom } = measured.scroller.getBoundingClientRect()
      let step = 0
      if (lastY < top + EDGE_TOP_PX) step = -Math.ceil((top + EDGE_TOP_PX - lastY) / 8)
      else if (lastY > bottom - EDGE_BOTTOM_PX) step = Math.ceil((lastY - (bottom - EDGE_BOTTOM_PX)) / 8)
      if (step !== 0) {
        const before = measured.scroller.scrollTop
        measured.scroller.scrollTop = before + step
        if (measured.scroller.scrollTop !== before) update()
      }
      frame = requestAnimationFrame(autoScroll)
    }

    function onPointerMove(event: PointerEvent) {
      if (event.pointerId !== pointerId) return
      lastY = event.clientY
      if (measured) update()
      else if (Math.hypot(event.clientX - startX, event.clientY - startY) > SLOP_PX) end(false)
    }
    const onPointerUp = (event: PointerEvent) => event.pointerId === pointerId && end(true)
    const onPointerCancel = (event: PointerEvent) => event.pointerId === pointerId && end(false)

    function end(drop: boolean) {
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
      cancelCurrent.current = null
      dragging.current = false
      if (measured) {
        setDrag(null)
        suppressClickUntil.current = Date.now() + 400
      }
      if (drop && current && current.to !== current.from) onMoveRef.current(current.from, current.to)
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerCancel)
    cancelCurrent.current = () => end(false)
  }

  /** Inline style for item `index`: the held item follows the finger, the others slide to make room. */
  function itemStyle(index: number): CSSProperties | undefined {
    if (!drag) return undefined
    if (index === drag.from) {
      return { transform: `translateY(${drag.offset}px)`, position: 'relative', zIndex: 10 }
    }
    return { transform: `translateY(${makeRoomShift(index, drag.from, drag.to, drag.size)}px)`, transition: 'transform 150ms ease' }
  }

  return { listRef, handleProps, itemStyle, draggingIndex: drag?.from ?? null }
}

/** The nearest ancestor that scrolls vertically (the tab's section), else the document. */
function scrollParent(element: HTMLElement): HTMLElement {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if (overflowY === 'auto' || overflowY === 'scroll') return node
  }
  return document.scrollingElement as HTMLElement
}
