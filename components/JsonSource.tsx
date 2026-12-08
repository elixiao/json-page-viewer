import { useLayoutEffect, useRef } from 'react'
import {
  clearJsonHighlights,
  createJsonHighlighter,
  observePaint,
} from '../core/jsonHighlights'
import {
  lowerBound,
  type JsonSyntaxModel,
  type JsonSyntaxScanner,
} from '../core/jsonSyntax'
import { useJsonSyntax } from '../hooks/useJsonSyntax'

// Measuring a single enormous, unwrapped line can be more costly than coloring it.
const MAX_MEASURED_LINE_LENGTH = 128 * 1024

function paintSource(
  card: HTMLElement,
  text: Text,
  { lineStarts, tokens }: JsonSyntaxModel,
) {
  const colors = createJsonHighlighter('source', tokens)
  const frame = card.getBoundingClientRect()
  const top = Math.max(frame.top, 0)
  const bottom = Math.min(frame.bottom, window.innerHeight)
  const left = Math.max(frame.left, 0)
  const right = Math.min(frame.left + card.clientWidth, window.innerWidth)
  if (top < bottom && left < right) {
    const measure = card.ownerDocument.createRange()
    function lineTop(index: number) {
      measure.setStart(text, lineStarts[index]!)
      measure.collapse(true)
      return measure.getBoundingClientRect().top
    }

    // Include the preceding line when it is partially visible at the top.
    const first = Math.max(
      0,
      lowerBound(lineStarts.length, (i) => lineTop(i) >= top) - 1,
    )
    const clip =
      card.scrollWidth > card.clientWidth ? { measure, left, right } : undefined
    for (let line = first; line < lineStarts.length; line++) {
      const from = lineStarts[line]!
      const to = lineStarts[line + 1] ?? text.length
      if (lineTop(line) >= bottom) break
      if (to - from <= MAX_MEASURED_LINE_LENGTH)
        colors.addLine(text, from, to, clip)
    }
  }
  colors.publish()
}

export function JsonSource({
  active,
  source,
  scan,
  wrap,
}: {
  active: boolean
  source: string
  scan?: JsonSyntaxScanner
  wrap: boolean
}) {
  const { model } = useJsonSyntax(source, scan)
  const element = useRef<HTMLPreElement>(null)

  useLayoutEffect(() => {
    const pre = element.current
    const card = pre?.parentElement
    const text = pre?.firstChild
    if (!active || !model || !card || !(text instanceof Text)) return
    const stop = observePaint(
      () => paintSource(card, text, model),
      [card, window],
      [card],
    )
    return () => {
      stop()
      clearJsonHighlights('source')
    }
  }, [active, model, source])

  return (
    <pre
      ref={element}
      className={`json-source${wrap ? ' json-source-wrap' : ''}`}
    >
      {source}
    </pre>
  )
}
