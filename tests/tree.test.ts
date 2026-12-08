import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isPathExpanded, normalizeExpandDepth } from '../core/tree'

await test('root counts as level one and depth applies to newly paginated nodes', () => {
  const overrides = new Map<string, boolean>()
  assert.equal(isPathExpanded('root', 1, overrides), true)
  assert.equal(isPathExpanded('root/0', 1, overrides), false)
  assert.equal(isPathExpanded('root/0/200', 3, overrides), true)
  assert.equal(isPathExpanded('root/0/200/0', 3, overrides), false)
  assert.equal(isPathExpanded('root', 0, overrides), false)
})
await test('individual overrides take precedence over default depth', () => {
  const overrides = new Map([
    ['root/0', false],
    ['root/1/0/0', true],
  ])
  assert.equal(isPathExpanded('root/0', 3, overrides), false)
  assert.equal(isPathExpanded('root/1/0/0', 3, overrides), true)
})
await test('invalid saved settings fall back to three levels', () => {
  for (const value of [undefined, null, '5', -1, 0, 6, 1.5, Infinity])
    assert.equal(normalizeExpandDepth(value), 3)
  assert.equal(normalizeExpandDepth(5), 5)
})
