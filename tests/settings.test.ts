import test from 'node:test'
import assert from 'node:assert/strict'
import { configurePlatform } from '../platform'
import { loadExpandDepth, saveExpandDepth } from '../core/settings'
import { DEFAULT_EXPAND_DEPTH } from '../core/tree'

void test('shared settings use the injected platform and tolerate unavailable storage', async () => {
  const data = new Map<string, unknown>()
  configurePlatform({
    languages: () => ['en'],
    readSetting: async (key) => data.get(key),
    writeSetting: async (key, value) => {
      data.set(key, value)
    },
  })
  assert.equal(await loadExpandDepth(), DEFAULT_EXPAND_DEPTH)
  await saveExpandDepth(2)
  assert.equal(await loadExpandDepth(), 2)
  data.set('defaultExpandDepth', 'invalid')
  assert.equal(await loadExpandDepth(), DEFAULT_EXPAND_DEPTH)
  configurePlatform({
    languages: () => ['en'],
    readSetting: async () => {
      throw new Error('storage unavailable')
    },
    writeSetting: async () => {
      throw new Error('storage unavailable')
    },
  })
  assert.equal(await loadExpandDepth(), DEFAULT_EXPAND_DEPTH)
  await assert.rejects(saveExpandDepth(2), /storage unavailable/)
})
