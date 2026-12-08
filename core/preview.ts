import { isContainer, type JsonContainer, type JsonNode } from './types'

const MAX_ENTRIES = 3
const MAX_TOKEN = 24
const MAX_TOTAL = 64
const PLAIN_KEY = /^"[^"\\]+"$/

/**
 * Short muted sample for collapsed containers. Display only: values are
 * truncated and keys lose their quotes, so nothing here is valid JSON.
 */
export function preview(node: JsonContainer): string {
  const entries: string[] = []
  let total = 0
  let more = node.children.length > MAX_ENTRIES
  for (const child of node.children.slice(0, MAX_ENTRIES)) {
    const label = child.key === undefined ? '' : `${plainKey(child.key)}: `
    const entry = label + sample(child.node)
    if (entries.length && total + entry.length > MAX_TOTAL) {
      more = true
      break
    }
    entries.push(entry)
    total += entry.length + 2
  }
  return entries.length ? entries.join(', ') + (more ? ', …' : '') : ''
}

function plainKey(raw: string): string {
  const name = PLAIN_KEY.test(raw) ? raw.slice(1, -1) : raw
  return name.length > MAX_TOKEN ? `${name.slice(0, MAX_TOKEN - 1)}…` : name
}

function sample(node: JsonNode): string {
  if (isContainer(node)) {
    const [open, close] = node.type === 'object' ? ['{', '}'] : ['[', ']']
    return node.children.length ? `${open}…${close}` : open + close
  }
  if (node.type === 'string') return cutString(node.raw, MAX_TOKEN)
  return node.raw.length > MAX_TOKEN
    ? `${node.raw.slice(0, MAX_TOKEN - 1)}…`
    : node.raw
}

/** Cut on an escape boundary so the sample never shows half a sequence. */
function cutString(raw: string, limit: number): string {
  if (raw.length <= limit) return raw
  let end = 1
  let index = 1
  while (index < raw.length - 1) {
    const width = raw[index] !== '\\' ? 1 : raw[index + 1] === 'u' ? 6 : 2
    // The trailing ellipsis and quote take two of the allowed characters.
    if (index + width > limit - 2) break
    index += width
    end = index
  }
  return `${raw.slice(0, end)}…"`
}
