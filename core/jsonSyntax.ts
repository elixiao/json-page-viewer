export const enum JsonTokenKind {
  Key,
  String,
  Number,
  Literal,
  Bracket,
}

export interface JsonSyntaxModel {
  lineStarts: Uint32Array
  // Each token stores start, end, kind and the matching bracket's offset plus one.
  tokens: Uint32Array
}

export const JSON_TOKEN_SIZE = 4

export type JsonSyntaxScanner = (
  text: string,
  signal: AbortSignal,
) => Promise<JsonSyntaxModel>

export function scanJsonSyntax(text: string): JsonSyntaxModel {
  const lineStarts = [0]
  for (
    let end = text.indexOf('\n');
    end >= 0;
    end = text.indexOf('\n', end + 1)
  )
    lineStarts.push(end + 1)

  const pattern =
    /["[\]{}]|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b/g
  const stringBoundary = /["\\\r\n]/g
  const nonSpace = /[^ \t\r\n]/g
  const stack: number[] = []
  let tokens = new Uint32Array(256)
  let used = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text))) {
    if (used === tokens.length) {
      const bigger = new Uint32Array(tokens.length * 2)
      bigger.set(tokens)
      tokens = bigger
    }
    const token = match[0]
    const start = match.index
    let end = pattern.lastIndex
    let kind: JsonTokenKind
    if (token === '"') {
      stringBoundary.lastIndex = end
      let boundary: RegExpExecArray | null
      while ((boundary = stringBoundary.exec(text))?.[0] === '\\') {
        const next = stringBoundary.lastIndex
        if (text[next] !== '\n' && text[next] !== '\r')
          stringBoundary.lastIndex++
      }
      const closed = boundary?.[0] === '"'
      end = boundary ? boundary.index + Number(closed) : text.length
      pattern.lastIndex = end
      nonSpace.lastIndex = end
      kind =
        closed && nonSpace.exec(text)?.[0] === ':'
          ? JsonTokenKind.Key
          : JsonTokenKind.String
    } else if ('{}[]'.includes(token)) {
      kind = JsonTokenKind.Bracket
      if (token === '{' || token === '[') stack.push(used)
      else {
        const previous = stack.pop()
        if (
          previous !== undefined &&
          text[tokens[previous]!] === (token === '}' ? '{' : '[')
        ) {
          tokens[previous + 3] = start + 1
          tokens[used + 3] = tokens[previous]! + 1
        } else {
          stack.length = 0
        }
      }
    } else {
      kind = /^[\d-]/.test(token) ? JsonTokenKind.Number : JsonTokenKind.Literal
    }
    tokens[used] = start
    tokens[used + 1] = end
    tokens[used + 2] = kind
    used += JSON_TOKEN_SIZE
  }
  return {
    lineStarts: Uint32Array.from(lineStarts),
    tokens: tokens.subarray(0, used),
  }
}

export function lowerBound(end: number, atOrAfter: (index: number) => boolean) {
  let start = 0
  while (start < end) {
    const middle = start + Math.floor((end - start) / 2)
    if (atOrAfter(middle)) end = middle
    else start = middle + 1
  }
  return start
}

export function firstJsonToken(tokens: Uint32Array, offset: number) {
  return (
    lowerBound(
      tokens.length / JSON_TOKEN_SIZE,
      (index) => tokens[index * JSON_TOKEN_SIZE + 1]! > offset,
    ) * JSON_TOKEN_SIZE
  )
}
