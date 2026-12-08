import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../core/parser'
import { format } from '../core/formatter'

await test('preserves big integers, exponent spelling, duplicate keys and key order', () => {
  const source = '{"id":12345678901234567890,"10":-0,"2":1.230e+50,"id":2}'
  assert.equal(format(parse(source)).replace(/\s/g, ''), source)
})
await test('nested values, escapes and dangerous keys remain data', () => {
  const source =
    '{"__proto__":{"a":[true,false,null,"<script> & \\" 中文",{},[]]}}'
  assert.deepEqual(JSON.parse(format(parse(source))), JSON.parse(source))
  assert.equal(Object.hasOwn(Object.prototype, 'a'), false)
})
await test('rejects invalid JSON and scalar roots', () => {
  for (const source of [
    'null',
    '42',
    '"a"',
    '{"a":01}',
    '[1,]',
    '{"a":1,}',
    '{}junk',
    '{a:1}',
    '[NaN]',
    '["\\x"]',
    '["\n"]',
    '[1 2]',
    '[+1]',
    '[.2]',
    '[1e]',
    '',
  ]) {
    assert.throws(() => parse(source), SyntaxError, source)
  }
})
await test('bounds size and nesting', () => {
  assert.throws(() => parse(' '.repeat(5_000_001)), RangeError)
  assert.throws(() => parse('['.repeat(130) + ']'.repeat(130)), RangeError)
})
await test('accepts JSON whitespace, empty containers and common payloads', () => {
  for (const value of [
    {},
    [],
    { code: 200, data: { name: '张三', age: 28 } },
    [1, -2, 0.2, null, true],
  ]) {
    assert.deepEqual(
      JSON.parse(format(parse(' \r\n' + JSON.stringify(value) + '\t'))),
      value,
    )
  }
})
