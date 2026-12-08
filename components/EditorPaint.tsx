import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { editorBracket } from '../core/editor'
import {
  addHighlight,
  clearJsonHighlights,
  createJsonHighlighter,
  observePaint,
  publishHighlights,
} from '../core/jsonHighlights'
import { lowerBound, type JsonSyntaxModel } from '../core/jsonSyntax'

const bracketHighlight = 'json-editor-bracket'
const unmatchedHighlight = 'json-editor-unmatched'
const searchHighlight = 'json-editor-search-hit'
const LINE_HEIGHT = 22
const PADDING = 12
// The plain mirror still makes the browser lay out the whole text. Bound that
// extra layout by the size of the native control, then use its visible rows.
const MIRROR_VIEWPORTS = 32
const bidiCharacters =
  /[\u0590-\u08ff\u200e\u200f\u202a-\u202e\u2066-\u2069\u{10800}-\u{10fff}\u{1e800}-\u{1eeff}]/u

function lineNumber(
  gutter: Node,
  document: Document,
  index: number,
  top: number,
) {
  const number = document.createElement('span')
  number.className = 'json-editor-gutter'
  number.textContent = String(index + 1)
  number.style.top = `${top}px`
  gutter.appendChild(number)
}

function matchingBracket(tokens: Uint32Array, cursor: number) {
  const previous = editorBracket(tokens, cursor - 1)
  const bracket = previous === undefined ? cursor : cursor - 1
  return { bracket, partner: previous ?? editorBracket(tokens, cursor) }
}

const activeNames = [bracketHighlight, unmatchedHighlight, searchHighlight]

function addActiveHighlights(
  highlights: Map<string, Highlight>,
  text: Text,
  from: number,
  to: number,
  { bracket, partner }: ReturnType<typeof matchingBracket>,
  match: Props['match'],
) {
  if (partner !== undefined) {
    const name = partner < 0 ? unmatchedHighlight : bracketHighlight
    for (const offset of [bracket, partner]) {
      if (offset >= from && offset < to)
        addHighlight(
          highlights,
          name,
          text,
          offset - from,
          offset - from + 1,
          1,
        )
    }
  }
  if (match && match.from < to && match.to > from) {
    addHighlight(
      highlights,
      searchHighlight,
      text,
      Math.max(from, match.from) - from,
      Math.min(to, match.to) - from,
      2,
    )
  }
}

function paintViewport(
  area: HTMLTextAreaElement,
  code: HTMLElement,
  gutter: HTMLElement,
  text: Text,
  model: JsonSyntaxModel,
  length: number,
) {
  code.style.width = `${area.clientWidth}px`
  code.style.transform = `translate(${-area.scrollLeft}px, ${-area.scrollTop}px)`
  const frame = area.getBoundingClientRect()
  const top = frame.top - LINE_HEIGHT
  const bottom = frame.top + area.clientHeight + LINE_HEIGHT
  const left = gutter.getBoundingClientRect().right
  const right = frame.left + area.clientWidth
  const measure = area.ownerDocument.createRange()
  function topAt(offset: number) {
    measure.setStart(text, offset)
    measure.collapse(true)
    return measure.getBoundingClientRect().top
  }
  const start = lowerBound(length + 1, (offset) => topAt(offset) >= top)
  const end = lowerBound(length + 1, (offset) => topAt(offset) > bottom)
  const { lineStarts, tokens } = model
  const firstLine = Math.max(
    0,
    lowerBound(lineStarts.length, (line) => lineStarts[line]! > start) - 1,
  )
  const numberOffset = PADDING - area.scrollTop - topAt(0)
  const numbers = area.ownerDocument.createDocumentFragment()
  const colors = createJsonHighlighter('editor', tokens)
  const clip = area.wrap === 'off' ? { measure, left, right } : undefined

  for (let line = firstLine; line < lineStarts.length; line++) {
    const from = lineStarts[line]!
    if (from >= end) break
    const y = topAt(from)
    if (y >= top)
      lineNumber(numbers, area.ownerDocument, line, y + numberOffset)
    const to = lineStarts[line + 1] ?? length
    colors.addLine(text, Math.max(start, from), Math.min(end, to, length), clip)
  }
  colors.publish()
  gutter.replaceChildren(numbers)
}

interface Props {
  editor: RefObject<HTMLTextAreaElement | null>
  text: string
  model: JsonSyntaxModel
  wrap: boolean
  cursor: number
  match: { from: number; to: number } | null
  onUnavailable: (unavailable: boolean) => void
}

function EditorMirror({ editor, text, model, wrap, cursor, match }: Props) {
  const code = useRef<HTMLDivElement>(null)
  const gutter = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const area = editor.current
    const layer = code.current
    const numbers = gutter.current
    const contents = layer?.firstChild
    if (!area || !layer || !numbers || !(contents instanceof Text)) return
    const stop = observePaint(
      () => paintViewport(area, layer, numbers, contents, model, text.length),
      [area],
      [area],
    )
    return () => {
      stop()
      clearJsonHighlights('editor')
    }
  }, [editor, model, text, wrap])

  useLayoutEffect(() => {
    const contents = code.current?.firstChild
    if (!(contents instanceof Text)) return
    const highlights = new Map<string, Highlight>()
    addActiveHighlights(
      highlights,
      contents,
      0,
      contents.length,
      matchingBracket(model.tokens, cursor),
      match,
    )
    publishHighlights(activeNames, highlights)
    return () => publishHighlights(activeNames)
  }, [cursor, match, model])

  return (
    <div className="json-editor-overlay" data-painted aria-hidden="true">
      <div className="json-editor-code" ref={code}>
        {text && !text.endsWith('\n') ? text : `${text}\u200b`}
      </div>
      <div className="json-editor-numbers" ref={gutter} />
    </div>
  )
}

function paintNativeRows(
  area: HTMLTextAreaElement,
  overlay: HTMLElement,
  props: Pick<Props, 'text' | 'model' | 'cursor' | 'match' | 'wrap'>,
) {
  const { text, model, cursor, match, wrap } = props
  const document = area.ownerDocument
  const root = area.getRootNode()
  if (!document.caretPositionFromPoint || !(root instanceof ShadowRoot))
    return false
  const frame = area.getBoundingClientRect()
  const style = getComputedStyle(area)
  const inset = Number.parseFloat(style.paddingLeft)
  const localLeft =
    Math.max(frame.left + inset - (area.scrollLeft ? 24 : 0), 0) + 0.25
  const localRight =
    Math.min(frame.left + area.clientWidth, frame.right, window.innerWidth) - 1
  const viewportTop = Math.max(frame.top, 0) + 0.5
  const viewportBottom =
    Math.min(frame.top + area.clientHeight, frame.bottom, window.innerHeight) -
    1
  const { lineStarts, tokens } = model
  const colors = createJsonHighlighter('editor', tokens)
  const highlights = new Map<string, Highlight>()
  const rows = document.createDocumentFragment()
  const gutter = document.createElement('div')
  gutter.className = 'json-editor-numbers'
  const bracket = matchingBracket(tokens, cursor)
  let lastLine = -1
  const rowOrigin = frame.top + PADDING - area.scrollTop
  let y =
    rowOrigin +
    Math.max(0, Math.floor((viewportTop - rowOrigin) / LINE_HEIGHT)) *
      LINE_HEIGHT
  const hitOptions = { shadowRoots: [root] }

  for (; y < viewportBottom && localRight > localLeft; y += LINE_HEIGHT) {
    const point =
      (Math.max(viewportTop, y) + Math.min(viewportBottom, y + LINE_HEIGHT)) / 2
    const start = document.caretPositionFromPoint(localLeft, point, hitOptions)
    let end = document.caretPositionFromPoint(localRight, point, hitOptions)
    if (end?.offsetNode !== area) {
      // An overlay scrollbar can cover the right edge during native scrolling.
      end = document.caretPositionFromPoint(localRight - 16, point, hitOptions)
    }
    if (start?.offsetNode !== area || end?.offsetNode !== area) return false
    const from = start.offset
    const line =
      lowerBound(lineStarts.length, (index) => lineStarts[index]! > from) - 1
    const lineStart = lineStarts[line]!
    const lineEnd = (lineStarts[line + 1] ?? text.length + 1) - 1
    const to = Math.min(end.offset, lineEnd)
    // A partial bidirectional row needs its original paragraph to preserve order.
    if (to < from || to - from > area.clientWidth * 4) return false
    const content = text.slice(from, to)
    if (
      (from !== lineStart || to !== lineEnd) &&
      (bidiCharacters.test(content) ||
        (!wrap && from !== lineStart && content.includes('\t')))
    )
      return false
    const caret = start.getClientRect()
    if (caret && from === text.length && caret.bottom < y && lastLine === line)
      break
    if (line !== lastLine && (!wrap || from === lineStart)) {
      lineNumber(gutter, document, line, y - frame.top)
      lastLine = line
    }
    if (content) {
      const left = wrap || !caret ? inset : caret.left - frame.left
      const row = document.createElement('div')
      row.className = 'json-editor-window-row'
      row.style.left = `${left}px`
      row.style.top = `${y - frame.top}px`
      const node = document.createTextNode(content)
      row.append(node)
      rows.append(row)
      colors.addText(node, from, to, from)
      addActiveHighlights(highlights, node, from, to, bracket, match)
    }
  }
  rows.append(gutter)
  overlay.replaceChildren(rows)
  colors.publish()
  publishHighlights(activeNames, highlights)
  return true
}

function EditorWindow({
  editor,
  onUnavailable,
  text,
  model,
  cursor,
  match,
  wrap,
}: Props) {
  const overlay = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const area = editor.current
    const layer = overlay.current
    if (!area || !layer) return
    const update = () => {
      const painted = paintNativeRows(area, layer, {
        text,
        model,
        cursor,
        match,
        wrap,
      })
      if (!painted) {
        layer.replaceChildren()
        clearJsonHighlights('editor')
        publishHighlights(activeNames)
      }
      layer.toggleAttribute('data-painted', painted)
      onUnavailable(!painted)
    }
    const stop = observePaint(update, [area, window], [area])
    return () => {
      stop()
      clearJsonHighlights('editor')
      publishHighlights(activeNames)
    }
  }, [editor, onUnavailable, text, model, cursor, match, wrap])

  return (
    <div className="json-editor-overlay" aria-hidden="true" ref={overlay} />
  )
}

export function EditorPaint(props: Props) {
  const { editor, model, onUnavailable, text, wrap } = props
  const [mirror, setMirror] = useState<boolean>()
  useLayoutEffect(() => {
    const area = editor.current
    if (!area) return
    const check = () => {
      // Invisible characters can add work without making the control scroll.
      const cells = (area.clientWidth / 8) * (area.clientHeight / LINE_HEIGHT)
      const fits =
        text.length <= cells * MIRROR_VIEWPORTS &&
        area.scrollWidth <= area.clientWidth * MIRROR_VIEWPORTS &&
        area.scrollHeight <= area.clientHeight * MIRROR_VIEWPORTS
      setMirror(fits)
      if (fits) onUnavailable(false)
    }
    check()
    const observer = new ResizeObserver(check)
    observer.observe(area)
    return () => observer.disconnect()
  }, [editor, model, onUnavailable, text, wrap])

  if (mirror === undefined) return null
  return mirror ? <EditorMirror {...props} /> : <EditorWindow {...props} />
}
