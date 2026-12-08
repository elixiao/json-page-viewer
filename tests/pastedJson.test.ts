import assert from 'node:assert/strict'
import { test } from 'node:test'
import { format } from '../core/formatter'
import { LIMITS, parse } from '../core/parser'
import { parsePastedJson } from '../core/pastedJson'

await test('decodes one layer around pasted objects and arrays', () => {
  const object =
    '{"filterFieldList":[{"name":"searchKey","value":"3191"}],"combineId":1369}'
  for (const source of [object, `[${object}]`]) {
    const wrapped = JSON.stringify(source)
    for (const input of [wrapped, wrapped.slice(1, -1)]) {
      assert.deepEqual(parsePastedJson(` \n${input}\t`), {
        root: parse(source),
        unescaped: true,
      })
      assert.throws(() => parse(input), SyntaxError)
    }
  }
})

await test('preserves inner escapes, duplicate keys and numeric tokens', () => {
  const source = String.raw`{"path":"C:\\temp","note":"a\n\"b\"","id":12345678901234567890,"id":-0}`
  const expected = format(parse(source))
  const ordinary = parsePastedJson(source)
  assert.equal(ordinary.unescaped, false)
  assert.equal(format(ordinary.root), expected)
  const wrapped = JSON.stringify(source)
  for (const input of [wrapped, wrapped.slice(1, -1)]) {
    const escaped = parsePastedJson(input)
    assert.equal(escaped.unescaped, true)
    assert.equal(format(escaped.root), expected)
  }
})

await test('rejects malformed JSON, scalar strings and double encoding', () => {
  for (const input of [
    String.raw`{\"a\":}`,
    String.raw`{\"a\":\"\x\"}`,
    '"42"',
    JSON.stringify(JSON.stringify('{"a":1}')),
  ]) {
    assert.throws(() => parsePastedJson(input), SyntaxError, input)
  }
})

await test('enforces limits before and after decoding', () => {
  assert.throws(
    () => parsePastedJson(`"${' '.repeat(LIMITS.maxChars)}"`),
    RangeError,
  )
  const levels = LIMITS.maxDepth + 2
  const deep = '['.repeat(levels) + ']'.repeat(levels)
  assert.throws(() => parsePastedJson(JSON.stringify(deep)), RangeError)
})
