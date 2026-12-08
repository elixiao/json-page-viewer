import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const server = await preview({
  configFile: 'vite.web.config.ts',
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE,
})
try {
  for (const locale of ['en-US', 'zh-CN', 'fr-FR']) {
    const context = await browser.newContext({ locale })
    try {
      if (locale === 'zh-CN') {
        await context.addInitScript(() => {
          const BrowserWorker = window.Worker
          window.Worker = class extends BrowserWorker {
            override postMessage(message: unknown) {
              if (message !== '{"stall":true}') super.postMessage(message)
            }
          }
        })
      }
      const page = await context.newPage()
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      const address = server.httpServer.address()
      assert.ok(address && typeof address !== 'string')
      const origin = `http://127.0.0.1:${address.port}`
      await page.goto(origin)
      const zh = locale === 'zh-CN'
      const languageButton = page.getByRole('button', {
        name: zh ? '语言' : 'Language',
        exact: true,
      })
      assert.equal(await page.title(), zh ? 'JSON 查看器' : 'JSON Viewer')
      if (zh) {
        const editor = page.getByRole('textbox', { name: 'JSON 内容' })
        const themeButton = page.getByRole('button', {
          name: '主题',
          exact: true,
        })
        const systemTheme = page.getByRole('button', {
          name: '跟随系统',
          exact: true,
        })
        const lightTheme = page.getByRole('button', {
          name: '浅色',
          exact: true,
        })
        const darkTheme = page.getByRole('button', {
          name: '深色',
          exact: true,
        })
        const viewer = page.locator('#app')
        const background = () =>
          viewer.evaluate((host) => getComputedStyle(host).backgroundColor)

        await page.emulateMedia({ colorScheme: 'light' })
        await themeButton.click()
        assert.equal(await systemTheme.getAttribute('aria-pressed'), 'true')
        await page.keyboard.press('Tab')
        await page.keyboard.press('Escape')
        assert.equal(await themeButton.getAttribute('aria-expanded'), 'false')
        await editor.fill('{"draft":true}')
        await themeButton.click()
        await darkTheme.click()
        assert.equal(await background(), 'rgb(24, 33, 49)')
        assert.equal(await editor.inputValue(), '{"draft":true}')
        await page.reload()
        await themeButton.click()
        assert.equal(await darkTheme.getAttribute('aria-pressed'), 'true')
        await page.emulateMedia({ colorScheme: 'dark' })
        await lightTheme.click()
        assert.equal(await background(), 'rgb(255, 255, 255)')
        await themeButton.click()
        await systemTheme.click()
        assert.equal(await background(), 'rgb(24, 33, 49)')
        await page.emulateMedia({ colorScheme: 'light' })
        await page.waitForFunction(() =>
          document.querySelector('#app[data-theme=light]'),
        )
        assert.equal(await background(), 'rgb(255, 255, 255)')

        await editor.fill('{\n  "bad": }\n}')
        await editor.press('Control+Enter')
        await page
          .getByRole('button', { name: '跳到第 2 行，第 10 列' })
          .click()
        assert.equal(
          await editor.evaluate(
            (element: HTMLTextAreaElement) => element.selectionStart,
          ),
          11,
        )
        const lossless = '{"a":12345678901234567890,"a":-0}'
        const formatted = '{\n  "a": 12345678901234567890,\n  "a": -0\n}'
        const wrapped = JSON.stringify(lossless)
        const formatButton = page.getByRole('button', {
          name: '格式化',
          exact: true,
        })
        const unescapeNotice = page.getByText('已去除一层转义', { exact: true })
        for (const input of [wrapped, wrapped.slice(1, -1)]) {
          await editor.fill(input)
          await formatButton.click()
          assert.equal(await editor.inputValue(), formatted)
          await unescapeNotice.waitFor()
        }
        await formatButton.click()
        assert.equal(await editor.inputValue(), formatted)
        await unescapeNotice.waitFor({ state: 'hidden' })
        await page.waitForFunction(
          () => CSS.highlights.get('json-editor-key')?.size === 2,
        )
        assert.equal(await page.locator('.json-editor-gutter').count(), 4)
        await editor.evaluate((element: HTMLTextAreaElement) =>
          element.setSelectionRange(0, 0),
        )
        await editor.press('ArrowRight')
        await page.waitForFunction(
          () => CSS.highlights.get('json-editor-bracket')?.size === 2,
        )
        await editor.press('Control+f')
        const find = page.getByRole('searchbox', { name: '在编辑器中查找' })
        await find.fill('"a"')
        await find.press('Enter')
        const first = await editor.evaluate(
          (element: HTMLTextAreaElement) => element.selectionStart,
        )
        await find.press('Enter')
        const second = await editor.evaluate(
          (element: HTMLTextAreaElement) => element.selectionStart,
        )
        assert.ok(first < second)
        await page.waitForFunction(() =>
          CSS.highlights.has('json-editor-search-hit'),
        )
        await find.press('Escape')
        const wrap = page.getByRole('button', { name: '自动换行' })
        await wrap.click()
        assert.equal(await editor.getAttribute('wrap'), 'off')
        await wrap.click()
        assert.equal(await editor.getAttribute('wrap'), 'soft')
        const large =
          '{\n"payload":"' + 'a'.repeat(2_000_000) + '",\n"ready":true\n}'
        await editor.fill(large)
        await editor.evaluate((area) => (area.scrollTop = 0))
        await page.waitForFunction(() =>
          CSS.highlights.has('json-editor-string'),
        )
        await page
          .locator('.json-editor-gutter')
          .filter({ hasText: /^1$/ })
          .waitFor()
        await editor.press('Control+Enter')
        await page.getByRole('button', { name: '更多操作' }).click()
        await page.getByRole('button', { name: '查看原文' }).click()
        await page.waitForFunction(() =>
          CSS.highlights.has('json-source-literal'),
        )
        assert.equal(
          await page.evaluate(() => CSS.highlights.has('json-source-string')),
          false,
        )
        const backToTree = page.getByRole('button', { name: '返回树形' })
        await backToTree.click()
        await page
          .getByRole('button', { name: '编辑 JSON', exact: true })
          .click()
        assert.equal((await editor.inputValue()).length, large.length)

        await wrap.click()
        const dense =
          '[' + '0,'.repeat(480) + '123456789,' + '0,'.repeat(49_519) + '0]'
        await editor.fill(dense)
        await page.waitForFunction(() =>
          CSS.highlights.has('json-editor-number'),
        )
        const ranges = await page.evaluate(
          () => CSS.highlights.get('json-editor-number')?.size ?? 0,
        )
        assert.ok(ranges > 0 && ranges < 500)
        await editor.evaluate((area) => (area.scrollLeft = 8_000))
        await page.waitForFunction(() =>
          [...(CSS.highlights.get('json-editor-number') ?? [])].some(
            ({ startContainer, startOffset, endOffset }) =>
              startContainer.textContent?.slice(startOffset, endOffset) ===
              '123456789',
          ),
        )

        const openSource = async () => {
          await editor.press('Control+Enter')
          await page.getByRole('button', { name: '更多操作' }).click()
          await page.getByRole('button', { name: '查看原文' }).click()
        }
        const editJson = page.getByRole('button', { name: '编辑 JSON' })
        const source = page.locator('pre.json-source')
        await openSource()
        assert.equal(await source.textContent(), dense)
        await page.waitForFunction(() =>
          CSS.highlights.has('json-source-number'),
        )
        assert.equal(
          await page.evaluate(() => CSS.highlights.has('json-editor-number')),
          false,
        )
        await source.evaluate((pre) => {
          const text = pre.firstChild as Text
          const offset = text.data.indexOf('123456789')
          const range = document.createRange()
          range.setStart(text, offset)
          range.collapse(true)
          pre.parentElement!.scrollLeft =
            range.getBoundingClientRect().left -
            pre.getBoundingClientRect().left -
            40
        })
        await page.waitForFunction(() => {
          const ranges = CSS.highlights.get('json-source-number')
          return (
            ranges &&
            ranges.size < 500 &&
            [...ranges].some(
              ({ startContainer, startOffset, endOffset }) =>
                startContainer.textContent?.slice(startOffset, endOffset) ===
                '123456789',
            )
          )
        })
        await backToTree.click()
        assert.equal(
          await page.evaluate(() => CSS.highlights.has('json-source-number')),
          false,
        )
        await editJson.click()

        const manyLines = '[\n' + '0,\n'.repeat(2_000) + '987654321\n]'
        await editor.fill(manyLines)
        await editor.evaluate((area) => (area.scrollTop = 0))
        const gutters = page.locator('.json-editor-gutter')
        await gutters.filter({ hasText: /^1$/ }).waitFor()
        await editor.evaluate((area) => (area.scrollTop = area.scrollHeight))
        await gutters.filter({ hasText: /^2003$/ }).waitFor()
        assert.ok((await gutters.count()) < 100)
        await openSource()
        await source.waitFor()
        await page.evaluate(() =>
          window.scrollTo(0, document.documentElement.scrollHeight),
        )
        await page.waitForFunction(() => {
          const ranges = CSS.highlights.get('json-source-number')
          return (
            ranges &&
            ranges.size < 100 &&
            [...ranges].some(
              ({ startContainer, startOffset, endOffset }) =>
                startContainer.textContent?.slice(startOffset, endOffset) ===
                '987654321',
            )
          )
        })
        await backToTree.click()
        await editJson.click()

        const paused = page.getByText('行号和语法高亮已暂停。', { exact: true })
        await editor.fill('{"stall":true}')
        await paused.waitFor()
        assert.equal(await gutters.count(), 0)
        assert.equal(await editor.inputValue(), '{"stall":true}')
        await editor.fill('{"ready":true}')
        await paused.waitFor({ state: 'hidden' })
        await page.waitForFunction(() => CSS.highlights.has('json-editor-key'))
      }
      await page
        .getByRole('textbox')
        .fill(JSON.stringify({ hello: { world: 1 }, note: 'x'.repeat(240) }))
      await page
        .getByRole('button', {
          name: zh ? '预览' : 'Preview',
          exact: true,
        })
        .click()
      await page
        .getByRole('button', { name: zh ? '搜索' : 'Search', exact: true })
        .click()
      await page.getByRole('searchbox').fill('world')
      await page.locator('.search-hit').waitFor()
      const moreButton = page.getByRole('button', {
        name: zh ? '更多操作' : 'More actions',
        exact: true,
      })
      await moreButton.click()
      const morePanel = page.getByRole('group', {
        name: zh ? '更多操作' : 'More actions',
        exact: true,
      })
      assert.deepEqual(
        await morePanel.locator(':scope > button').allTextContents(),
        zh
          ? ['查看原文', '复制原文', '全宽显示']
          : ['View original', 'Copy original', 'Full width'],
      )
      if (zh) {
        await page.getByRole('button', { name: '主题', exact: true }).click()
        await page.getByRole('button', { name: '深色', exact: true }).click()
        assert.equal(
          await page.locator('#app').getAttribute('data-theme'),
          'dark',
        )
        assert.equal(await page.getByRole('searchbox').inputValue(), 'world')
        await page.locator('.search-hit').waitFor()

        const content = page.locator('.viewer-content')
        const readingColumn = await content.boundingBox()
        const card = content.locator('.card')
        const cardBox = await card.boundingBox()
        const searchBox = await page.getByRole('search').boundingBox()
        const viewportWidth = await page.evaluate(
          () => document.documentElement.clientWidth,
        )
        assert.ok(readingColumn && cardBox && searchBox)
        assert.equal(readingColumn.width, 960)
        assert.equal(readingColumn.x, (viewportWidth - 960) / 2)
        assert.equal(searchBox.x + searchBox.width, cardBox.x + cardBox.width)
        assert.equal(
          (await page.locator('.viewer-header h1').boundingBox())?.x,
          cardBox.x,
        )
        assert.equal(
          (await page.locator('.viewer-document-bar button').boundingBox())?.x,
          cardBox.x,
        )
        assert.ok(
          await card.evaluate((element) => {
            element.scrollLeft = element.scrollWidth
            const canScroll = element.scrollLeft > 0
            element.scrollLeft = 0
            return canScroll
          }),
        )
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth),
          viewportWidth,
        )

        const fullWidth = page.getByRole('button', {
          name: '全宽显示',
          exact: true,
        })
        await fullWidth.click()
        assert.equal((await content.boundingBox())?.width, viewportWidth)
        assert.equal(await page.getByRole('searchbox').inputValue(), 'world')
        await moreButton.click()
        assert.equal(await fullWidth.getAttribute('aria-pressed'), 'true')
        await fullWidth.click()
        assert.equal((await content.boundingBox())?.width, 960)
        await moreButton.click()
      }
      await languageButton.click()
      await page
        .getByRole('button', { name: zh ? 'English' : '简体中文', exact: true })
        .click()
      await page
        .getByRole('button', { name: zh ? 'Close search' : '关闭搜索' })
        .waitFor()
      assert.equal(await page.getByRole('searchbox').inputValue(), 'world')
      await page.locator('.search-hit').waitFor()
      await page
        .getByRole('button', { name: zh ? 'Language' : '语言', exact: true })
        .click()
      await page
        .getByRole('button', { name: zh ? 'Auto' : '自动', exact: true })
        .click()
      await page
        .getByRole('button', { name: zh ? '关闭搜索' : 'Close search' })
        .waitFor()
      await page
        .getByRole('button', {
          name: zh ? '更多操作' : 'More actions',
          exact: true,
        })
        .click()

      await page
        .getByRole('button', { name: zh ? '关闭搜索' : 'Close search' })
        .click()
      assert.equal(
        await page
          .getByRole('button', { name: zh ? '搜索' : 'Search', exact: true })
          .evaluate(
            (el) =>
              el.getRootNode() instanceof ShadowRoot &&
              (el.getRootNode() as ShadowRoot).activeElement === el,
          ),
        true,
      )
      await page
        .getByRole('button', {
          name: zh ? '展开层级' : 'Expansion depth',
          exact: true,
        })
        .click()
      await page
        .getByRole('button', {
          name: zh ? '展开 2 层' : 'Expand 2 levels',
          exact: true,
        })
        .click()
      await page.waitForFunction(
        () => localStorage.getItem('defaultExpandDepth') === '2',
      )
      await page.reload()
      assert.equal(await page.getByRole('textbox').inputValue(), '')
      assert.equal(
        await page.evaluate(() => localStorage.getItem('defaultExpandDepth')),
        '2',
      )

      await page.getByRole('textbox').fill('{"draft":true}')
      const chinese = page.getByRole('button', {
        name: '简体中文',
        exact: true,
      })
      await languageButton.click()
      await chinese.click()
      await page.waitForFunction(() => document.title === 'JSON 查看器')
      assert.equal(
        await page.getByRole('textbox').inputValue(),
        '{"draft":true}',
      )
      await page.waitForFunction(
        () => localStorage.getItem('language') === '"zh-cn"',
      )
      await page.reload()
      await page.getByRole('button', { name: '预览', exact: true }).waitFor()
      const chineseLanguageButton = page.getByRole('button', {
        name: '语言',
        exact: true,
      })
      assert.equal(await chinese.count(), 0)
      await chineseLanguageButton.click()
      assert.equal(await chinese.getAttribute('aria-pressed'), 'true')
      await page.keyboard.press('Escape')
      assert.equal(
        await chineseLanguageButton.getAttribute('aria-expanded'),
        'false',
      )

      const escaped = String.raw`{\"combineId\":1369}`
      await page.getByRole('textbox').fill(escaped)
      await page.getByRole('button', { name: '预览', exact: true }).click()
      await page.getByText('已去除一层转义', { exact: true }).waitFor()
      await page.getByText('1369', { exact: true }).waitFor()
      await page.getByRole('button', { name: '编辑 JSON', exact: true }).click()
      assert.equal(await page.getByRole('textbox').inputValue(), escaped)
      const [fileChooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        page.getByText('从文件加载', { exact: true }).click(),
      ])
      await fileChooser.setFiles({
        name: 'escaped.json',
        mimeType: 'application/json',
        buffer: Buffer.from(escaped),
      })
      await page.getByRole('alert').waitFor()
      await page.getByRole('textbox').fill('{"combineId":42}')
      await page.getByRole('button', { name: '预览', exact: true }).click()
      await page.getByText('42', { exact: true }).waitFor()
      assert.equal(await page.getByText('已去除一层转义').count(), 0)

      assert.deepEqual(errors, [])
      console.log(
        `PASS web ${locale}: import, search, focus, settings and no document persistence`,
      )
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
  await new Promise<void>((resolve, reject) =>
    server.httpServer.close((error) => (error ? reject(error) : resolve())),
  )
}
