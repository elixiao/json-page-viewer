import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../core/parser'
import { buildSearchIndex, searchIndex, revealAncestors } from '../core/search'

await test('searches decoded keys and values once per node, preserving duplicate positions', () => {
  const index = buildSearchIndex(
    parse(
      '{"Hello":"HELLO","hello":null,"escaped":"\\u4f60\\u597d","number":12345678901234567890}',
    ),
  )
  assert.deepEqual(searchIndex(index, 'hello'), ['root/0', 'root/1'])
  assert.deepEqual(searchIndex(index, '你好'), ['root/2'])
  assert.deepEqual(searchIndex(index, '12345678901234567890'), ['root/3'])
  assert.deepEqual(searchIndex(index, 'null'), ['root/1'])
  assert.deepEqual(searchIndex(index, ''), [])
  assert.deepEqual(searchIndex(index, 'missing'), [])
})

await test('finds deeply nested results beyond the initial page and reveals every ancestor', () => {
  const source = JSON.stringify(
    Array.from({ length: 450 }, (_, id) => ({ nested: { id } })),
  )
  assert.deepEqual(searchIndex(buildSearchIndex(parse(source)), '449'), [
    'root/449/0/0',
  ])
  assert.deepEqual(revealAncestors('root/449/0/0'), [
    { path: 'root', count: 600 },
    { path: 'root/449', count: 200 },
    { path: 'root/449/0', count: 200 },
  ])
  assert.deepEqual(revealAncestors('root/199'), [{ path: 'root', count: 200 }])
  assert.deepEqual(revealAncestors('root/200'), [{ path: 'root', count: 400 }])
})
