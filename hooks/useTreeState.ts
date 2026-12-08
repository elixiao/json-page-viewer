import { t } from '../core/i18n'
import { useCallback, useState } from 'react'
import { revealAncestors } from '../core/search'
import { isPathExpanded, normalizeExpandDepth, PAGE_SIZE } from '../core/tree'

export function useTreeState(
  initialDepth: number,
  announce: (message: string) => void,
) {
  const [activeDepth, setActiveDepth] = useState(initialDepth)
  const [overrides, setOverrides] = useState<ReadonlyMap<string, boolean>>(
    () => new Map(),
  )
  const [pageSizes, setPageSizes] = useState<ReadonlyMap<string, number>>(
    () => new Map(),
  )

  const [pageStarts, setPageStarts] = useState<ReadonlyMap<string, number>>(
    () => new Map(),
  )

  function isExpanded(path: string) {
    return isPathExpanded(path, activeDepth, overrides)
  }

  function toggle(path: string) {
    setOverrides((previous) =>
      new Map(previous).set(path, !isPathExpanded(path, activeDepth, previous)),
    )
  }

  function showMore(path: string) {
    setPageSizes((previous) =>
      new Map(previous).set(
        path,
        (previous.get(path) ?? PAGE_SIZE) + PAGE_SIZE,
      ),
    )
  }

  const reveal = useCallback((path: string) => {
    const ancestors = revealAncestors(path)
    setOverrides((previous) => {
      const next = new Map(previous)
      ancestors.forEach((entry) => next.set(entry.path, true))
      return next
    })
    setPageStarts((previous) => {
      const next = new Map(previous)
      ancestors.forEach((entry) =>
        next.set(entry.path, entry.count - PAGE_SIZE),
      )
      return next
    })
    setPageSizes((previous) => {
      const next = new Map(previous)
      ancestors.forEach((entry) => next.set(entry.path, PAGE_SIZE))
      return next
    })
  }, [])

  function previousPage(path: string) {
    setPageStarts((previous) =>
      new Map(previous).set(
        path,
        Math.max(0, (previous.get(path) ?? 0) - PAGE_SIZE),
      ),
    )
    setPageSizes((previous) => new Map(previous).set(path, PAGE_SIZE))
  }

  function applyDepth(depth: number) {
    const value = normalizeExpandDepth(depth)
    setActiveDepth(value)
    setOverrides(new Map())
  }

  function collapse() {
    setActiveDepth(0)
    setOverrides(new Map())
    announce(t('collapsedNotice'))
  }

  function expand() {
    setActiveDepth(Infinity)
    setOverrides(new Map())
    announce(t('expandedNotice'))
  }

  return {
    activeDepth,
    customDepth: overrides.size > 0,
    isExpanded,
    pageSizes,
    pageStarts,
    previousPage,
    toggle,
    showMore,
    reveal,
    applyDepth,
    collapse,
    expand,
  }
}

export type TreeState = ReturnType<typeof useTreeState>
