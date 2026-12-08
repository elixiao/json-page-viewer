import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import english from '../i18n/locales/en/messages.json'
import { t, uiLanguage, initializeLanguage } from '../core/i18n'
import { parse } from '../core/parser'

void test('all catalogs contain the same keys and substitution markers', () => {
  for (const locale of readdirSync('i18n/locales')) {
    const catalog = JSON.parse(
      readFileSync(`i18n/locales/${locale}/messages.json`, 'utf8'),
    ) as Record<string, { message: string }>
    assert.deepEqual(
      Object.keys(catalog).sort(),
      Object.keys(english).sort(),
      locale,
    )
    for (const [key, entry] of Object.entries(english)) {
      assert.ok(catalog[key]?.message.trim(), `${locale}: ${key}`)
      assert.deepEqual(
        catalog[key]!.message.match(/\$\d+/g)?.sort() ?? [],
        entry.message.match(/\$\d+/g)?.sort() ?? [],
        `${locale}: ${key}`,
      )
    }
  }
})

void test('English fallback and substitution preserve user text literally', () => {
  assert.equal(t('viewerTitle'), 'JSON Viewer')
  assert.equal(t('expandLevels', 3), 'Expand 3 levels')
  assert.equal(
    t('namedNodeActions', '$& <script>'),
    'Node actions for $& <script>',
  )
  assert.equal(uiLanguage(), 'en')
})

void test('parser errors use translated messages, including invalid string escapes', () => {
  assert.throws(() => parse('1'), {
    message: 'Only objects or arrays are supported',
  })
  assert.throws(() => parse('{"x":"\\q"}'), /Invalid JSON at position/)
})

void test('locale resolution handles Chinese, regional variants, preferences and fallback', () => {
  try {
    initializeLanguage(['zh-CN'])
    assert.equal(t('expandLevels', 2), '展开 2 层')
    assert.equal(uiLanguage(), 'zh-cn')
    initializeLanguage(['en-GB'])
    assert.equal(t('viewerTitle'), 'JSON Viewer')
    initializeLanguage(['fr-FR', 'zh_CN'])
    assert.equal(t('viewerTitle'), 'JSON 查看器')
    initializeLanguage(['fr-FR'])
    assert.equal(t('viewerTitle'), 'JSON Viewer')
    assert.equal(uiLanguage(), 'en')
  } finally {
    initializeLanguage(['en'])
  }
})
