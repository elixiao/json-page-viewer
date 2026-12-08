import { isContainer, type JsonNode } from './types'

export function minify(node: JsonNode): string {
  if (!isContainer(node)) return node.raw
  const [open, close] = node.type === 'object' ? ['{', '}'] : ['[', ']']
  return (
    open +
    node.children
      .map(
        ({ key, node: child }) =>
          (key === undefined ? '' : key + ':') + minify(child),
      )
      .join(',') +
    close
  )
}

export function format(node: JsonNode, depth = 0): string {
  if (!isContainer(node)) return node.raw
  const [open, close] = node.type === 'object' ? ['{', '}'] : ['[', ']']
  if (!node.children.length) return open + close
  return (
    open +
    '\n' +
    node.children
      .map(
        ({ key, node: child }) =>
          '  '.repeat(depth + 1) +
          (key === undefined ? '' : key + ': ') +
          format(child, depth + 1),
      )
      .join(',\n') +
    '\n' +
    '  '.repeat(depth) +
    close
  )
}
