import { firstJsonToken, JSON_TOKEN_SIZE, JsonTokenKind } from './jsonSyntax'

const colors: Partial<Record<JsonTokenKind, string>> = {
  [JsonTokenKind.Key]: 'key',
  [JsonTokenKind.String]: 'string',
  [JsonTokenKind.Number]: 'number',
  [JsonTokenKind.Literal]: 'literal',
}

type Surface = 'editor' | 'source'
const MAX_VISIBLE_RANGES = 4_096
const CLIP_INTERVAL = 128

export function addHighlight(
  highlights: Map<string, Highlight>,
  name: string,
  text: Text,
  from: number,
  to: number,
  priority = 0,
) {
  let highlight = highlights.get(name)
  if (!highlight) {
    highlight = new Highlight()
    highlight.priority = priority
    highlights.set(name, highlight)
  }
  highlight.add(
    new StaticRange({
      startContainer: text,
      endContainer: text,
      startOffset: from,
      endOffset: to,
    }),
  )
}

export function publishHighlights(
  names: readonly string[],
  highlights?: ReadonlyMap<string, Highlight>,
) {
  for (const name of names) {
    const highlight = highlights?.get(name)
    if (highlight) CSS.highlights.set(name, highlight)
    else CSS.highlights.delete(name)
  }
}

const syntaxNames = {
  editor: Object.values(colors).map((color) => `json-editor-${color}`),
  source: Object.values(colors).map((color) => `json-source-${color}`),
}

export function clearJsonHighlights(surface: Surface) {
  publishHighlights(syntaxNames[surface])
}

interface HorizontalClip {
  measure: Range
  left: number
  right: number
}

export function createJsonHighlighter(surface: Surface, tokens: Uint32Array) {
  const highlights = new Map<string, Highlight>()
  let count = 0

  function addText(text: Text, from: number, to: number, base = 0) {
    if (from >= to || count >= MAX_VISIBLE_RANGES) return
    for (
      let token = firstJsonToken(tokens, from);
      token < tokens.length &&
      tokens[token]! < to &&
      count < MAX_VISIBLE_RANGES;
      token += JSON_TOKEN_SIZE
    ) {
      const color = colors[tokens[token + 2] as JsonTokenKind]
      if (!color) continue
      addHighlight(
        highlights,
        `json-${surface}-${color}`,
        text,
        Math.max(from, tokens[token]!) - base,
        Math.min(to, tokens[token + 1]!) - base,
      )
      count++
    }
  }

  function addLine(
    text: Text,
    from: number,
    to: number,
    clip?: HorizontalClip,
  ) {
    if (from >= to || count >= MAX_VISIBLE_RANGES) return
    if (clip) {
      clip.measure.setStart(text, from)
      clip.measure.setEnd(text, to)
      const rect = clip.measure.getBoundingClientRect()
      if (rect.right <= clip.left || rect.left >= clip.right) return
      if (to - from > CLIP_INTERVAL) {
        const middle = from + Math.floor((to - from) / 2)
        addLine(text, from, middle, clip)
        addLine(text, middle, to, clip)
        return
      }
    }
    addText(text, from, to)
  }

  return {
    addText,
    addLine,
    publish: () => publishHighlights(syntaxNames[surface], highlights),
  }
}

export function observePaint(
  update: () => void,
  scrollTargets: readonly EventTarget[],
  resizeTargets: readonly Element[],
) {
  let frame = 0
  function paint() {
    frame = 0
    update()
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint)
  }

  paint()
  for (const target of scrollTargets)
    target.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule, { passive: true })
  const observer = new ResizeObserver(schedule)
  for (const target of resizeTargets) observer.observe(target)
  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
    for (const target of scrollTargets)
      target.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
  }
}
