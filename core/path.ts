import {
  isContainer,
  type JsonChild,
  type JsonContainer,
  type JsonNode,
} from './types'
import { ROOT_PATH } from './tree'

/** Object keys keep their raw token so path text stays faithful to the source. */
export type PathSegment =
  | { readonly kind: 'key'; readonly raw: string }
  | { readonly kind: 'index'; readonly index: number }

export interface ResolvedPath {
  readonly node: JsonNode
  readonly segments: readonly PathSegment[]
  /** Duplicate keys are preserved by the parser but no path text can address them. */
  readonly ambiguous: boolean
}

const JS_IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/
const JQ_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/
const INDEX = /^\d+$/

/** Keys are validated string tokens, so decoding cannot fail. */
export function decodeJsonString(raw: string): string {
  return JSON.parse(raw) as string
}

/** Walk the index path used by the tree state and collect addressable segments. */
export function resolvePath(
  root: JsonContainer,
  path: string,
): ResolvedPath | null {
  const parts = path.split('/')
  if (parts.shift() !== ROOT_PATH) return null
  let node: JsonNode = root
  const segments: PathSegment[] = []
  let ambiguous = false
  for (const part of parts) {
    if (!isContainer(node) || !INDEX.test(part)) return null
    const index = Number(part)
    // The annotation keeps inference out of the node reassignment cycle.
    const child: JsonChild | undefined = node.children[index]
    if (!child) return null
    if (child.key === undefined) segments.push({ kind: 'index', index })
    else {
      segments.push({ kind: 'key', raw: child.key })
      if (!ambiguous && repeatsKey(node, index, child.key)) ambiguous = true
    }
    node = child.node
  }
  return { node, segments, ambiguous }
}

/** Compare raw tokens first; only escaped keys need decoding to be certain. */
function repeatsKey(
  parent: JsonContainer,
  index: number,
  raw: string,
): boolean {
  const escaped = raw.includes('\\')
  let name: string | undefined
  for (let position = 0; position < parent.children.length; position++) {
    if (position === index) continue
    const other = parent.children[position]?.key
    if (other === undefined) continue
    if (other === raw) return true
    if (!escaped && !other.includes('\\')) continue
    name ??= decodeJsonString(raw)
    if (decodeJsonString(other) === name) return true
  }
  return false
}

/** Dot notation where the key allows it, otherwise a JSON quoted bracket. */
function bracketPath(segments: readonly PathSegment[], base: string): string {
  return segments.reduce((text, segment) => {
    if (segment.kind === 'index') return `${text}[${segment.index}]`
    const name = decodeJsonString(segment.raw)
    return JS_IDENTIFIER.test(name)
      ? `${text}.${name}`
      : `${text}[${JSON.stringify(name)}]`
  }, base)
}

/** RFC 9535 accepts double quoted names, so JSON escaping is reusable here. */
export function jsonPath(segments: readonly PathSegment[]): string {
  return bracketPath(segments, '$')
}

export function jsPath(
  segments: readonly PathSegment[],
  base = 'data',
): string {
  return bracketPath(segments, base)
}

export function jqPath(segments: readonly PathSegment[]): string {
  let text = ''
  for (const segment of segments) {
    // A jq path cannot start with a bracket, so the leading dot stays explicit.
    const lead = text === '' ? '.' : ''
    if (segment.kind === 'index') {
      text += `${lead}[${segment.index}]`
      continue
    }
    const name = decodeJsonString(segment.raw)
    text += JQ_IDENTIFIER.test(name)
      ? `.${name}`
      : `${lead}[${JSON.stringify(name)}]`
  }
  return text || '.'
}
