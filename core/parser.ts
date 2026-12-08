import { t } from './i18n'
import {
  isContainer,
  type JsonChild,
  type JsonContainer,
  type JsonNode,
} from './types'

export const LIMITS = Object.freeze({
  maxChars: 5_000_000,
  maxDepth: 128,
  maxNodes: 100_000,
})

export class JsonSyntaxError extends SyntaxError {
  constructor(readonly offset: number) {
    super(t('invalidJson', offset))
  }
}

export function parse(source: string): JsonContainer {
  if (source.length > LIMITS.maxChars) throw new RangeError(t('charLimit'))
  let offset = 0
  let count = 0
  function space(): void {
    while (/[\x20\t\r\n]/.test(source[offset] ?? '\0')) offset++
  }
  function fail(): never {
    throw new JsonSyntaxError(offset)
  }
  function string(): string {
    const start = offset++
    while (offset < source.length) {
      const char = source[offset]!
      if (char === '"') return source.slice(start, ++offset)
      if (char < ' ') fail()
      offset++
      if (char === '\\') {
        const escaped = source[offset]
        if (escaped === 'u') {
          for (let digit = 0; digit < 4; digit++) {
            offset++
            if (!/[0-9a-f]/i.test(source[offset] ?? '')) fail()
          }
        } else if (!escaped || !'"\\/bfnrt'.includes(escaped)) {
          fail()
        }
        offset++
      }
    }
    fail()
  }
  function value(depth: number): JsonNode {
    space()
    if (depth > LIMITS.maxDepth || ++count > LIMITS.maxNodes)
      throw new RangeError(t('structureLimit'))
    const start = offset
    const char = source[offset]
    if (char === '{' || char === '[') {
      const type = char === '{' ? 'object' : 'array'
      const close = type === 'object' ? '}' : ']'
      const children: JsonChild[] = []
      offset++
      space()
      if (source[offset] !== close) {
        while (true) {
          space()
          let key: string | undefined
          if (type === 'object') {
            if (source[offset] !== '"') fail()
            key = string()
            space()
            if (source[offset] !== ':') fail()
            offset++
          }
          children.push({ key, node: value(depth + 1) })
          space()
          if (source[offset] !== ',') break
          offset++
        }
      }
      if (source[offset] !== close) fail()
      offset++
      return { type, children }
    }
    if (char === '"') return { type: 'string', raw: string() }
    const match =
      /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(
        source.slice(offset),
      )
    if (!match) fail()
    offset += match[0].length
    const raw = source.slice(start, offset)
    return {
      type:
        raw === 'null'
          ? 'null'
          : /^(true|false)$/.test(raw)
            ? 'boolean'
            : 'number',
      raw,
    }
  }
  const root = value(0)
  space()
  if (offset !== source.length) fail()
  if (!isContainer(root)) throw new SyntaxError(t('containerOnly'))
  return root
}
