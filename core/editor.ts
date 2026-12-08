import { firstJsonToken, JsonTokenKind } from './jsonSyntax'

export function editorBracket(tokens: Uint32Array, offset: number) {
  const index = firstJsonToken(tokens, offset)
  if (tokens[index] === offset && tokens[index + 2] === JsonTokenKind.Bracket)
    return tokens[index + 3]! - 1
}

// Report original line/column and the equivalent offset in the native textarea,
// which represents both CRLF and lone CR as LF.
export function editorPosition(text: string, offset: number) {
  const end = Math.min(text.length, Math.max(0, offset))
  let line = 1
  let start = 0
  let removed = 0
  for (let i = 0; i < end; i++) {
    if (text[i] === '\r' || text[i] === '\n') {
      if (text[i] === '\r' && text[i + 1] === '\n' && i + 1 < end) {
        i++
        removed++
      }
      line++
      start = i + 1
    }
  }
  return { line, column: end - start + 1, offset: end - removed }
}

export function findEditorMatch(
  text: string,
  query: string,
  start: number,
  end: number,
  backwards: boolean,
): number {
  if (!query) return -1
  if (!backwards) {
    const next = text.indexOf(query, end)
    return next === -1 ? text.indexOf(query) : next
  }
  const previous =
    start >= query.length ? text.lastIndexOf(query, start - query.length) : -1
  return previous === -1 ? text.lastIndexOf(query) : previous
}
