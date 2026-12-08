import { parse } from './parser'
import type { JsonContainer } from './types'

export function parsePastedJson(source: string): {
  root: JsonContainer
  unescaped: boolean
} {
  try {
    return { root: parse(source), unescaped: false }
  } catch (originalError) {
    // Do not bypass the parser's resource limits or retry unexpected errors.
    if (!(originalError instanceof SyntaxError)) throw originalError

    const text = source.trim()
    const first = text[0]
    if (first !== '"' && first !== '{' && first !== '[') throw originalError
    if (first !== '"' && !text.includes('\\')) throw originalError

    try {
      // Decode the transport string only. Parse its contents with the lossless parser.
      const decoded: unknown = JSON.parse(first === '"' ? text : `"${text}"`)
      if (typeof decoded === 'string') {
        return { root: parse(decoded), unescaped: true }
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
    throw originalError
  }
}
