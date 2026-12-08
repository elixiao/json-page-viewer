import { useCallback, useEffect, useRef, useState } from 'react'
import type { JsonContainer } from '../core/types'

/** Only one row menu is open at a time, so its state lives above the tree. */
export function useNodeMenu(
  root: JsonContainer,
  copy: (text: string) => Promise<boolean>,
) {
  const [path, setPath] = useState<string | null>(null)
  const [copiedAction, setCopiedAction] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const latestCopy = useRef(copy)
  useEffect(() => {
    latestCopy.current = copy
  })
  useEffect(() => () => clearTimeout(timer.current), [])

  const close = useCallback(() => {
    clearTimeout(timer.current)
    setPath(null)
    setCopiedAction(null)
  }, [])

  const toggle = useCallback((next: string) => {
    clearTimeout(timer.current)
    setCopiedAction(null)
    setPath((current) => (current === next ? null : next))
  }, [])

  const run = useCallback(async (action: string, text: string) => {
    const copied = await latestCopy.current(text)
    clearTimeout(timer.current)
    setCopiedAction(copied ? action : null)
    if (copied) timer.current = setTimeout(() => setCopiedAction(null), 2000)
  }, [])

  return { root, path, copiedAction, toggle, close, run }
}

export type NodeMenuState = ReturnType<typeof useNodeMenu>
