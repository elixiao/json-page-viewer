import assert from 'node:assert/strict'
import { test } from 'node:test'
import { editorBracket, editorPosition, findEditorMatch } from '../core/editor'
import {
  firstJsonToken,
  JSON_TOKEN_SIZE,
  JsonTokenKind,
  scanJsonSyntax,
} from '../core/jsonSyntax'
import { JsonSyntaxError, parse } from '../core/parser'
import { parsePastedJson } from '../core/pastedJson'

await test('decorates JSON without treating escaped quotes or brackets in strings as syntax', () => {
  const input = '{"field"\r\n' + String.raw`: ["[\"{}]", -0, 1.25e-4, null]}`
  const { lineStarts, tokens } = scanJsonSyntax(input)
  assert.deepEqual([...lineStarts], [0, input.indexOf('\n') + 1])
  assert.equal(tokens[firstJsonToken(tokens, 1) + 2], JsonTokenKind.Key)
  const numbers: string[] = []
  const brackets: string[] = []
  for (let i = 0; i < tokens.length; i += JSON_TOKEN_SIZE) {
    const token = input.slice(tokens[i], tokens[i + 1])
    if (tokens[i + 2] === JsonTokenKind.Number) numbers.push(token)
    if (tokens[i + 2] === JsonTokenKind.Bracket) brackets.push(token)
  }
  assert.deepEqual(numbers, ['-0', '1.25e-4'])
  assert.deepEqual(brackets, ['{', '[', ']', '}'])
  assert.equal(editorBracket(tokens, 0), input.length - 1)
  assert.equal(editorBracket(tokens, input.indexOf('["')), input.length - 2)
  assert.equal(editorBracket(scanJsonSyntax('{]').tokens, 0), -1)
})

await test('maps parser locations to line, column and native textarea offsets', () => {
  for (const [source, offset, line, column] of [
    ['{\r\n "bad": }', 11, 2, 9],
    ['{\r "bad": }', 10, 2, 9],
    ['{"bad" 0}', 7, 1, 8],
    [String.raw`{"bad":"\u123g"}`, 13, 1, 14],
    [String.raw`{"bad":"\q"}`, 9, 1, 10],
    ['{\n "a": 1', 9, 2, 8],
  ] as const) {
    assert.throws(
      () => parse(source),
      (error: unknown) => {
        assert.ok(error instanceof JsonSyntaxError)
        assert.equal(error.offset, offset)
        assert.deepEqual(editorPosition(source, offset), {
          line,
          column,
          offset: source.slice(0, offset).replace(/\r\n/g, '\n').length,
        })
        return true
      },
    )
  }
  assert.throws(
    () => parsePastedJson(String.raw`{\"bad\":}`),
    (error: unknown) => error instanceof JsonSyntaxError && error.offset === 1,
  )
})

await test('literal search advances in both directions and wraps at either end', () => {
  const input = 'first.x first.X first.x'
  assert.equal(findEditorMatch(input, '.x', 0, 0, false), 5)
  assert.equal(findEditorMatch(input, '.x', 5, 7, false), 21)
  assert.equal(findEditorMatch(input, '.x', 21, 23, false), 5)
  assert.equal(findEditorMatch(input, '.x', 5, 7, true), 21)
  assert.equal(findEditorMatch(input, '.x', 21, 23, true), 5)
  assert.equal(findEditorMatch(input, 'missing', 0, 0, false), -1)
  assert.equal(findEditorMatch(input, '', 0, 0, true), -1)
})

await test('indexes long strings and dense drafts without fixed input cutoffs', () => {
  const log = '{"payload":"' + 'a'.repeat(3_000_000) + '"}'
  const { tokens } = scanJsonSyntax(log)
  assert.equal(tokens.length, 4 * JSON_TOKEN_SIZE)
  assert.equal(
    tokens[firstJsonToken(tokens, log.length - 3) + 2],
    JsonTokenKind.String,
  )
  const dense = '[\n' + '0,\n'.repeat(25_000) + '0]'
  const model = scanJsonSyntax(dense)
  assert.equal(model.tokens.length, 25_003 * JSON_TOKEN_SIZE)
  assert.equal(model.lineStarts.length, 25_002)
  assert.equal(editorBracket(model.tokens, dense.length - 1), 0)
})
