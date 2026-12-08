import { decodeJsonString } from './path'
import { isContainer, type JsonContainer, type JsonNode } from './types'
import { PAGE_SIZE, ROOT_PATH } from './tree'

export interface SearchEntry {
  readonly path: string
  readonly key: string
  readonly value: string
}

/** Index the entire syntax tree, including collapsed and paginated children. */
export function buildSearchIndex(root: JsonContainer): SearchEntry[] {
  const entries: SearchEntry[] = []
  function visit(node: JsonNode, path: string, key?: string) {
    entries.push({
      path,
      key: key === undefined ? '' : decodeJsonString(key).toLowerCase(),
      value: isContainer(node)
        ? ''
        : (node.type === 'string'
            ? decodeJsonString(node.raw)
            : node.raw
          ).toLowerCase(),
    })
    if (isContainer(node))
      node.children.forEach((child, index) =>
        visit(child.node, `${path}/${index}`, child.key),
      )
  }
  visit(root, ROOT_PATH)
  return entries
}

/** Literal, case-insensitive matching; each matching node counts once. */
export function searchIndex(
  entries: readonly SearchEntry[],
  query: string,
): string[] {
  const needle = query.toLowerCase()
  return needle === ''
    ? []
    : entries
        .filter(
          (entry) => entry.key.includes(needle) || entry.value.includes(needle),
        )
        .map((entry) => entry.path)
}

export function revealAncestors(
  path: string,
): { path: string; count: number }[] {
  const parts = path.split('/')
  return parts.slice(1).map((part, index) => ({
    path: parts.slice(0, index + 1).join('/'),
    count: Math.ceil((Number(part) + 1) / PAGE_SIZE) * PAGE_SIZE,
  }))
}
