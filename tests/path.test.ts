import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../core/parser'
import { format, minify } from '../core/formatter'
import { preview } from '../core/preview'
import { jqPath, jsPath, jsonPath, resolvePath } from '../core/path'

function resolve(source: string, path: string) {
  const resolved = resolvePath(parse(source), path)
  assert.ok(resolved, `expected ${path} to resolve`)
  return resolved
}

await test('paths address object keys and array indices', () => {
  const source = '{"user":{"id":7,"tags":["a","b"]}}'
  const { segments } = resolve(source, 'root/0/1/1')
  assert.equal(jsonPath(segments), '$.user.tags[1]')
  assert.equal(jqPath(segments), '.user.tags[1]')
  assert.equal(jsPath(segments), 'data.user.tags[1]')
  assert.equal(jsPath(segments, 'response'), 'response.user.tags[1]')
})

await test('the root node has no segments', () => {
  const { segments, node } = resolve('{"a":1}', 'root')
  assert.deepEqual(segments, [])
  assert.equal(node.type, 'object')
  assert.equal(jsonPath(segments), '$')
  assert.equal(jqPath(segments), '.')
  assert.equal(jsPath(segments), 'data')
})

await test('keys that are not identifiers switch to quoted brackets', () => {
  const source = '{"content-type":[{"x y":1}],"_ok":2}'
  const spaced = resolve(source, 'root/0/0/0').segments
  assert.equal(jsonPath(spaced), '$["content-type"][0]["x y"]')
  assert.equal(jqPath(spaced), '.["content-type"][0]["x y"]')
  assert.equal(jsPath(spaced), 'data["content-type"][0]["x y"]')
  const underscore = resolve(source, 'root/1').segments
  assert.equal(jqPath(underscore), '._ok')
})

await test('a leading array index keeps the jq dot', () => {
  const { segments } = resolve('[[10,20]]', 'root/0/1')
  assert.equal(jsonPath(segments), '$[0][1]')
  assert.equal(jqPath(segments), '.[0][1]')
  assert.equal(jsPath(segments), 'data[0][1]')
})

await test('escaped keys are decoded before being re-quoted', () => {
  const { segments } = resolve('{"a\\"b":1}', 'root/0')
  assert.equal(jsonPath(segments), '$["a\\"b"]')
  assert.equal(jsPath(segments), 'data["a\\"b"]')
})

await test('duplicate keys are reported as ambiguous', () => {
  assert.equal(resolve('{"a":1,"b":2}', 'root/0').ambiguous, false)
  assert.equal(resolve('{"a":1,"a":2}', 'root/1').ambiguous, true)
  // Different tokens can still decode to the same name.
  assert.equal(resolve('{"a":1,"\\u0061":2}', 'root/0').ambiguous, true)
  assert.equal(resolve('{"a":1,"\\u0062":2}', 'root/0').ambiguous, false)
  assert.equal(resolve('[1,1]', 'root/0').ambiguous, false)
})

await test('out of range and malformed paths resolve to null', () => {
  const root = parse('{"a":[1]}')
  assert.equal(resolvePath(root, 'root/1'), null)
  assert.equal(resolvePath(root, 'root/0/0/0'), null)
  assert.equal(resolvePath(root, 'root//'), null)
  assert.equal(resolvePath(root, 'root/-1'), null)
  assert.equal(resolvePath(root, 'other/0'), null)
})

await test('node copy keeps original tokens in both widths', () => {
  const source = '{"n":[1e1000,-0,{"deep":"x"},[]]}'
  const { node } = resolve(source, 'root/0')
  assert.equal(minify(node), '[1e1000,-0,{"deep":"x"},[]]')
  assert.equal(
    format(node),
    '[\n  1e1000,\n  -0,\n  {\n    "deep": "x"\n  },\n  []\n]',
  )
  assert.equal(minify(resolve(source, 'root/0/0').node), '1e1000')
})

await test('collapsed preview samples the first entries', () => {
  assert.equal(
    preview(parse('{"id":1,"ok":true,"nil":null}')),
    'id: 1, ok: true, nil: null',
  )
  assert.equal(preview(parse('[1,2,3,4]')), '1, 2, 3, …')
  assert.equal(
    preview(parse('{"a":{"b":1},"c":[],"d":{},"e":[1]}')),
    'a: {…}, c: [], d: {}, …',
  )
})

await test('preview truncates long tokens without splitting escapes', () => {
  const long = preview(parse('{"k":"0123456789012345678901234567890"}'))
  assert.equal(long, 'k: "012345678901234567890…"')
  const escaped = preview(parse('{"k":"0123456789012345678\\u0041b"}'))
  assert.equal(escaped, 'k: "0123456789012345678…"')
  const quoted = preview(parse('{"k":"012345678901234567890\\"b"}'))
  assert.equal(quoted, 'k: "012345678901234567890…"')
  assert.equal(preview(parse('{"k":"01234567890123456789012"}')), long)
})

await test('preview stops once the sample gets wide', () => {
  const wide = preview(
    parse(
      '{"first":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","second":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"}',
    ),
  )
  assert.equal(wide, 'first: "aaaaaaaaaaaaaaaaaaaaa…", …')
  assert.equal(preview(parse('[[]]')), '[]')
})
