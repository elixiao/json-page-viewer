import { useLayoutEffect, useRef, type RefObject } from 'react'

/** Native top layer avoids clipping by the scrollable JSON card. */
export function usePopover(
  open: boolean,
  anchor: RefObject<HTMLElement | null>,
) {
  const panel = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = panel.current
    if (!open || !element) return
    element.showPopover()
    function position() {
      const trigger = anchor.current
      if (!trigger || !element) return
      const rect = trigger.getBoundingClientRect()
      const bounds = element.getBoundingClientRect()
      const gap = 8
      const left = Math.max(
        gap,
        Math.min(
          rect.right - bounds.width,
          window.innerWidth - bounds.width - gap,
        ),
      )
      const below = rect.bottom + gap
      const top =
        below + bounds.height <= window.innerHeight - gap
          ? below
          : Math.max(gap, rect.top - bounds.height - gap)
      element.style.left = `${left}px`
      element.style.top = `${top}px`
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(element)
    window.addEventListener('resize', position)
    document.addEventListener('scroll', position, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      document.removeEventListener('scroll', position, true)
      if (element.matches(':popover-open')) element.hidePopover()
    }
  }, [open, anchor])
  return panel
}
