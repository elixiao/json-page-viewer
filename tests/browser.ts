import { createServer } from 'node:http'
import { gzipSync } from 'node:zlib'
import { mkdtemp, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'
import { chromium, type BrowserContext } from 'playwright'
const source =
  '{"code":200,"data":{"name":"张三","id":12345678901234567890,"enabled":true,"items":[1,null,{"message":"你好，世界"}]}}'
const hits = new Map<string | undefined, number>()
const server = createServer((req, res) => {
  hits.set(req.url, (hits.get(req.url) ?? 0) + 1)
  let body = source
  let type = 'text/html;charset=UTF-8'
  if (req.url === '/json') type = 'application/json'
  if (req.url === '/text-json') type = 'text/json'
  if (req.url === '/plain') type = 'text/plain;charset=UTF-8'
  if (req.url === '/xml') {
    type = 'application/xml'
    body = '<root/>'
  }
  if (req.url === '/site')
    body =
      '<html><head><title>Normal</title></head><body><h1>文档</h1><pre>' +
      source +
      '</pre></body></html>'
  if (req.url === '/html-after-load')
    body = `<html><head><script>
      window.addEventListener('load', () => {
        document.head.replaceChildren()
        document.body.textContent = ${JSON.stringify(source)}
      })
    </script></head><body></body></html>`
  if (req.url === '/invalid') body = '{"broken":}'
  if (req.url === '/markup') body = '{"text":"<b>hello</b>"}'
  if (req.url === '/duplicates')
    body = '{"same":{"value":1},"same":{"value":2}}'
  if (req.url === '/escaped') {
    type = 'application/json'
    body = JSON.stringify({
      html: '<script>window.__jsonExecuted = true</script>',
      entity: '&amp;',
    })
  }
  if (req.url === '/timestamps')
    body =
      '{"createdAt":1560096000000,"updated_at":1560096000,"orderId":1560096000000,"value":0,"huge":12345678901234567890}'
  if (req.url === '/huge')
    body = JSON.stringify(
      Array.from({ length: 50000 }, (_, id) => `item-${id}`),
    )
  if (req.url === '/large')
    body = JSON.stringify(Array.from({ length: 450 }, (_, id) => ({ id })))
  res.writeHead(200, { 'Content-Type': type, 'Content-Encoding': 'gzip' })
  res.end(gzipSync(body))
})
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
const address = server.address()
if (!address || typeof address === 'string')
  throw new Error('Missing test server port')
const base = `http://127.0.0.1:${address.port}`
const profile = await mkdtemp(join(tmpdir(), 'json-viewer-test-'))
let context: BrowserContext | undefined
try {
  const extension = resolve('.output/chrome-mv3')
  context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE,
    args: [
      '--lang=zh-CN',
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
    ],
    viewport: { width: 1280, height: 800 },
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  // The first navigation must recognize Chromium's native text/json document.
  const firstPage = await context.newPage()
  await firstPage.goto(base + '/text-json')
  await firstPage.locator('#json-page-viewer').waitFor({ timeout: 5000 })
  await firstPage.close()
  const worker =
    context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
  const extensionId = new URL(worker.url()).host
  const importer = await context.newPage()
  await importer.goto(`chrome-extension://${extensionId}/viewer.html`)
  const editor = importer.getByRole('textbox', { name: 'JSON 内容' })
  const previewButton = importer.getByRole('button', {
    name: '预览',
    exact: true,
  })
  await editor.fill('{"broken":}')
  await importer.waitForFunction(() => CSS.highlights.has('json-editor-key'))
  await previewButton.click()
  assert.match(await importer.getByRole('alert').innerText(), /无效 JSON/)
  assert.equal(await editor.inputValue(), '{"broken":}')
  await editor.fill(source)
  await previewButton.click()
  await importer.getByRole('button', { name: '搜索', exact: true }).click()
  await importer.getByRole('searchbox').fill('张三')
  await importer.locator('.search-hit').waitFor({ state: 'visible' })
  assert.equal(
    await importer.locator('.search-path').textContent(),
    '$.data.name',
  )
  await importer.getByRole('button', { name: '编辑 JSON' }).click()
  assert.equal(await editor.inputValue(), source)
  await editor.fill('{"draft":true}')
  await importer.getByRole('button', { name: '放弃修改' }).waitFor()
  await previewButton.waitFor()
  await editor.fill(source)
  assert.equal(
    await importer.getByRole('button', { name: '放弃修改' }).count(),
    0,
  )
  const expandedBeforeEdit = await importer.locator('details[open]').count()
  await previewButton.click()
  assert.equal(await importer.getByRole('searchbox').inputValue(), '张三')
  assert.equal(
    await importer.locator('details[open]').count(),
    expandedBeforeEdit,
  )
  await importer.getByRole('button', { name: '复制', exact: true }).click()
  assert.match(
    await importer.evaluate(() => navigator.clipboard.readText()),
    /张三/,
  )
  await importer.getByRole('button', { name: '编辑 JSON' }).click()
  await editor.fill(source.replace('张三', '李四'))
  await previewButton.click()
  assert.match(await importer.getByRole('search').innerText(), /无匹配结果/)
  await importer.getByRole('searchbox').fill('李四')
  await importer.locator('.search-hit').waitFor({ state: 'visible' })
  assert.equal(
    await importer.locator('.search-path').textContent(),
    '$.data.name',
  )
  await importer.getByRole('button', { name: /^(复制|已复制)$/ }).click()
  const editedCopy = await importer.evaluate(() =>
    navigator.clipboard.readText(),
  )
  assert.match(editedCopy, /李四/)
  assert.doesNotMatch(editedCopy, /张三/)
  await importer.getByRole('button', { name: '编辑 JSON' }).click()
  await editor.fill('{"broken":}')
  await previewButton.click()
  assert.match(await importer.getByRole('alert').innerText(), /无效 JSON/)
  await importer.getByRole('button', { name: '放弃修改' }).click()
  assert.equal(await importer.getByRole('searchbox').inputValue(), '李四')
  await importer.getByRole('button', { name: '编辑 JSON' }).click()
  assert.equal(await editor.inputValue(), source.replace('张三', '李四'))
  // Editor search owns the shortcut without opening the retained tree search.
  const prevented = await editor.evaluate(
    (element) =>
      !element.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'f',
          ctrlKey: true,
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      ),
  )
  assert.equal(prevented, true)
  await importer.getByRole('searchbox', { name: '在编辑器中查找' }).waitFor()
  await importer
    .getByRole('searchbox', { name: '在编辑器中查找' })
    .press('Escape')
  const [fileChooser] = await Promise.all([
    importer.waitForEvent('filechooser'),
    importer.getByLabel('从文件加载', { exact: true }).press('Enter'),
  ])
  await fileChooser.setFiles({
    name: 'sample.json',
    mimeType: 'application/json',
    buffer: Buffer.from('\uFEFF{"file":12345678901234567890}'),
  })
  await importer.getByRole('button', { name: '编辑 JSON' }).waitFor()
  assert.match(
    await importer.locator('.tree').innerText(),
    /12345678901234567890/,
  )
  await importer.getByRole('button', { name: '编辑 JSON' }).click()
  const transfer = await importer.evaluateHandle(() => {
    const data = new DataTransfer()
    data.items.add(
      new File(['{"dropped":true}'], 'drop.json', { type: 'application/json' }),
    )
    return data
  })
  await importer
    .locator('.import-page')
    .dispatchEvent('drop', { dataTransfer: transfer })
  await transfer.dispose()
  await importer.getByRole('button', { name: '编辑 JSON' }).waitFor()
  assert.match(await importer.locator('.tree').innerText(), /dropped/)
  await importer.screenshot({ path: 'artifacts/import-viewer.png' })
  await importer.getByRole('button', { name: '编辑 JSON' }).click()
  await importer.setViewportSize({ width: 360, height: 780 })
  await importer.screenshot({ path: 'artifacts/import-mobile.png' })
  await importer.setViewportSize({ width: 1280, height: 800 })
  await editor.fill(
    JSON.stringify(Array.from({ length: 150 }, (_, id) => ({ id }))),
  )
  await previewButton.click()
  // Invoke the edit action without scrolling its button into view first.
  await importer.evaluate(() => window.scrollTo(0, 650))
  const readingY = await importer.evaluate(() => window.scrollY)
  assert.ok(readingY > 0)
  await importer
    .getByRole('button', { name: '编辑 JSON' })
    .evaluate((button: HTMLButtonElement) => button.click())
  await previewButton.click()
  assert.equal(await importer.evaluate(() => window.scrollY), readingY)
  await importer.getByRole('button', { name: '编辑 JSON' }).click()
  await editor.fill(
    JSON.stringify(Array.from({ length: 450 }, (_, id) => `item-${id}`)),
  )
  await previewButton.click()
  await importer.getByRole('button', { name: '搜索', exact: true }).click()
  await importer.getByRole('searchbox').fill('item-449')
  await importer.locator('.search-hit').waitFor({ state: 'visible' })
  await importer.getByRole('button', { name: '编辑 JSON' }).click()
  await previewButton.click()
  await importer.getByRole('button', { name: '关闭搜索' }).click()
  await importer.getByRole('button', { name: '编辑 JSON' }).click()
  await editor.fill('["short-list"]')
  await previewButton.click()
  assert.match(await importer.locator('.tree').innerText(), /short-list/)
  await importer.getByRole('button', { name: '编辑 JSON' }).click()
  await editor.fill(
    JSON.stringify(Array.from({ length: 450 }, (_, id) => `item-${id}`)),
  )
  await previewButton.click()
  await importer.getByRole('button', { name: '搜索', exact: true }).click()
  await importer.getByRole('searchbox').fill('item-449')
  await importer.locator('.search-hit').waitFor({ state: 'visible' })
  await importer.getByRole('button', { name: '编辑 JSON' }).click()
  await editor.fill('{"nested":{"items":[{"value":"item-449"}]}}')
  await previewButton.click()
  await importer.locator('.search-hit').waitFor({ state: 'visible' })
  assert.equal(
    await importer.locator('.search-path').textContent(),
    '$.nested.items[0].value',
  )
  await importer.getByRole('button', { name: '关闭搜索' }).click()
  await importer.getByRole('button', { name: '编辑 JSON' }).click()
  await editor.fill('["short-list"]')
  await previewButton.click()
  assert.match(await importer.locator('.tree').innerText(), /short-list/)
  await importer.reload()
  assert.equal(await editor.inputValue(), '')
  await importer.close()
  console.log(
    'PASS import, edit/cancel, retained state/scroll, refreshed search/copy and no persistence',
  )
  const page = await context.newPage()
  // Search must expose a result beyond pagination even when the whole tree is collapsed.
  await page.goto(base + '/large')
  await page.getByRole('button', { name: '展开层级', exact: true }).click()
  await page.getByRole('button', { name: '全部折叠', exact: true }).click()
  assert.equal(await page.getByRole('searchbox').count(), 0)
  const compactHeight = (await page.locator('header').boundingBox())?.height
  await page.keyboard.press('Control+f')
  const search = page.getByRole('searchbox', { name: '搜索键名或值' })
  await search.waitFor()
  assert.equal(
    (await page.locator('header').boundingBox())?.height,
    compactHeight,
  )
  await search.fill('449')
  await page.locator('.search-hit').waitFor({ state: 'visible' })
  assert.match(await page.locator('.search-hit').innerText(), /449/)
  assert.equal(await page.locator('.search-path').textContent(), '$[449].id')
  await search.fill('id')
  assert.match(await page.getByRole('search').innerText(), /1 \/ 450/)
  await search.press('Shift+Enter')
  assert.equal(await page.locator('.search-path').textContent(), '$[449].id')
  await search.press('Enter')
  assert.equal(await page.locator('.search-path').textContent(), '$[0].id')
  await search.fill('no-such-result')
  assert.match(await page.getByRole('search').innerText(), /无匹配结果/)
  assert.equal(await page.locator('.search-hit').count(), 0)
  await search.press('Escape')
  assert.equal(await search.count(), 0)
  await page.goto(base + '/huge')
  await page.getByRole('button', { name: '搜索', exact: true }).click()
  await search.fill('item-49999')
  await page.locator('.search-hit').waitFor({ state: 'visible' })
  assert.equal(await page.locator('.search-path').textContent(), '$[49999]')
  assert.ok(
    (await page.locator('[data-node-path]').count()) <= 201,
    'A distant hit renders only one batch',
  )
  await page.getByRole('button', { name: '关闭搜索' }).click()
  await page.getByRole('button', { name: /上一批/ }).click()
  assert.ok((await page.locator('[data-node-path]').count()) <= 201)
  assert.equal(await page.locator('[data-node-path="root/49600"]').count(), 1)
  await page.setViewportSize({ width: 360, height: 400 })
  const edgeNode = page.locator('[data-node-path="root/49799"]')
  await edgeNode.getByRole('button').click()
  const menuBounds = await page.locator('.row-popover').boundingBox()
  assert.ok(
    menuBounds &&
      menuBounds.x >= 0 &&
      menuBounds.y >= 0 &&
      menuBounds.x + menuBounds.width <= 360 &&
      menuBounds.y + menuBounds.height <= 400,
    'Menu stays inside viewport',
  )
  await page.screenshot({ path: 'artifacts/menu-edge.png' })
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 1280, height: 800 })
  console.log(
    'PASS full-tree search, 50000-item bounded rendering and menu viewport bounds',
  )
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  for (const route of ['/html', '/json', '/plain', '/html-after-load']) {
    await page.goto(base + route)
    await page
      .locator('#json-page-viewer')
      .waitFor({ timeout: 5000 })
      .catch(async (error) => {
        console.log(await page.content())
        throw error
      })
    assert.equal(
      await page.locator('details[open]').count(),
      3,
      'Default expansion is three levels',
    )
    await page.getByRole('button', { name: '更多操作', exact: true }).click()
    await page.getByRole('button', { name: '查看原文', exact: true }).click()
    assert.equal(
      await page.locator('#json-page-viewer pre').textContent(),
      source,
    )
    await page.getByRole('button', { name: '更多操作', exact: true }).click()
    await page.getByRole('button', { name: '复制原文', exact: true }).click()
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      source,
    )
    await page.getByRole('button', { name: '更多操作', exact: true }).click()
    await page.keyboard.press('Escape')
    if (
      await page.getByRole('button', { name: '返回树形', exact: true }).count()
    )
      await page.getByRole('button', { name: '返回树形', exact: true }).click()
    await page
      .getByRole('button', { name: /^(复制|已复制)$/, exact: true })
      .click()
    assert.match(
      await page.evaluate(() => navigator.clipboard.readText()),
      /12345678901234567890/,
    )
    await page.getByRole('button', { name: '展开层级', exact: true }).click()
    await page.getByRole('button', { name: '全部折叠', exact: true }).click()
    assert.equal(await page.locator('details[open]').count(), 0)
    await page.getByRole('button', { name: '展开层级', exact: true }).click()
    await page.getByRole('button', { name: '全部展开', exact: true }).click()
    await page
      .locator('main')
      .getByRole('status')
      .filter({ hasText: '已全部展开' })
      .waitFor()
    assert.ok((await page.locator('details[open]').count()) > 1)
    assert.equal(hits.get(route), 1)
    console.log('PASS automatic detection + controls + no replay:', route)
  }
  for (const route of ['/site', '/invalid', '/markup', '/xml']) {
    await page.goto(base + route)
    assert.equal(await page.locator('#json-page-viewer').count(), 0)
    console.log('PASS untouched:', route)
  }
  await page.goto(base + '/large')
  await page.getByRole('button', { name: '显示更多（剩余 250 项）' }).click()
  await page.getByRole('button', { name: '显示更多（剩余 50 项）' }).click()
  assert.equal(await page.locator('details').count(), 451)
  await page.getByRole('button', { name: '展开层级', exact: true }).click()
  await page.getByRole('button', { name: '全部折叠', exact: true }).click()
  await page.locator('summary').first().focus()
  await page.keyboard.press('Enter')
  await page.locator('details').nth(450).waitFor({ state: 'attached' })
  assert.equal(await page.locator('details').count(), 451)
  console.log('PASS pagination retained after collapse and keyboard expansion')
  await page.goto(base + '/duplicates')
  await page.getByRole('button', { name: '展开层级', exact: true }).click()
  await page.getByRole('button', { name: '全部折叠', exact: true }).click()
  await page.locator('summary').first().click()
  const summaries = page.locator('summary')
  await summaries.nth(1).click()
  assert.equal(await page.locator('details[open]').count(), 2)
  assert.equal(await page.locator('details').nth(2).getAttribute('open'), null)
  await summaries.nth(2).click()
  assert.equal(await page.locator('details[open]').count(), 3)
  console.log('PASS duplicate keys have independent expansion state')
  const rowMenu = page.locator('.row-popover')
  await page
    .getByRole('button', { name: '"same" 的节点操作', exact: true })
    .first()
    .click()
  assert.equal(await page.locator('.row-path').textContent(), '$.same')
  assert.match((await page.locator('.row-note').textContent()) ?? '', /重复键/)
  await rowMenu.getByRole('button', { name: '复制值（压缩）' }).click()
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    '{"value":1}',
  )
  await page.keyboard.press('Escape')
  assert.equal(await rowMenu.count(), 0)
  console.log('PASS duplicate keys report an ambiguous path')
  await page.goto(base + '/html')
  const nameMenu = page.getByRole('button', {
    name: '"name" 的节点操作',
    exact: true,
  })
  await nameMenu.click()
  assert.equal(await page.locator('.row-path').textContent(), '$.data.name')
  await rowMenu.getByRole('button', { name: '复制 JSONPath' }).click()
  await rowMenu.getByRole('button', { name: '已复制' }).waitFor()
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    '$.data.name',
  )
  await rowMenu.getByRole('button', { name: '复制 jq 路径' }).click()
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    '.data.name',
  )
  await rowMenu.getByRole('button', { name: '复制 JS 访问路径' }).click()
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    'data.data.name',
  )
  await rowMenu.getByRole('button', { name: '复制文本（去引号）' }).click()
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    '张三',
  )
  await page.keyboard.press('Escape')
  assert.equal(await nameMenu.getAttribute('aria-expanded'), 'false')
  await page
    .getByRole('button', { name: '"items" 的节点操作', exact: true })
    .click()
  assert.equal(await page.locator('.row-path').textContent(), '$.data.items')
  await rowMenu.getByRole('button', { name: '复制值', exact: true }).click()
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /^\[\n {2}1,\n {2}null,/,
  )
  await page
    .locator('[data-node-path="root"]')
    .getByRole('button', { name: '节点操作', exact: true })
    .click()
  assert.equal(await page.locator('.row-path').textContent(), '$')
  await rowMenu.getByRole('button', { name: '复制值（压缩）' }).click()
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    source,
  )
  await page.getByRole('button', { name: '展开层级', exact: true }).click()
  await page.getByRole('button', { name: '全部折叠', exact: true }).click()
  assert.equal(await rowMenu.count(), 0, 'Collapsing closes an open row menu')
  assert.equal(await page.locator('details[open]').count(), 0)
  assert.match(
    (await page.locator('.preview').first().textContent()) ?? '',
    /2 项 · code: 200, data: \{…\}/,
  )
  await page.locator('summary').first().click()
  assert.equal(
    await page.locator('details[open]').count(),
    1,
    'Row actions never intercept the summary toggle',
  )
  console.log('PASS node paths, scoped copies and collapsed previews')
  await page.goto(base + '/escaped')
  await page.getByRole('button', { name: '更多操作', exact: true }).click()
  await page.getByRole('button', { name: '查看原文', exact: true }).click()
  assert.match((await page.locator('pre').textContent()) ?? '', /<script>/)
  assert.match((await page.locator('pre').textContent()) ?? '', /&amp;/)
  assert.equal(
    await page.evaluate(() => Object.hasOwn(window, '__jsonExecuted')),
    false,
  )
  console.log('PASS markup remains literal data')
  await page.goto(base + '/html')
  await page.getByRole('button', { name: '展开层级', exact: true }).click()
  await page.getByRole('button', { name: '全部展开', exact: true }).click()
  await page
    .locator('main')
    .getByRole('status')
    .filter({ hasText: '已全部展开' })
    .waitFor()
  await mkdir('artifacts', { recursive: true })
  await page.screenshot({ path: 'artifacts/viewer.png' })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.screenshot({ path: 'artifacts/viewer-dark.png' })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto(base + '/timestamps')
  await page.locator('.timestamp-hint').first().waitFor()
  assert.equal(await page.locator('.timestamp-hint').count(), 2)
  assert.match(
    (await page.locator('.timestamp-hint').first().textContent()) ?? '',
    /2019-06-10 00:00:00.000/,
  )
  await page
    .getByRole('button', { name: '按时间查看 1560096000000', exact: true })
    .first()
    .click()
  assert.equal(
    await page.locator('.timestamp-hint').count(),
    2,
    'Inline dates remain visible while controls are open',
  )
  await page.getByLabel('时间戳时区', { exact: true }).selectOption('UTC')
  assert.match(
    (await page.locator('.timestamp-hint').first().textContent()) ?? '',
    /2019-06-09 16:00:00.000/,
  )
  assert.match(
    (await page.locator('.timestamp-result').textContent()) ?? '',
    /2019-06-09 16:00:00.000/,
  )
  await page.getByLabel('时间戳单位', { exact: true }).selectOption('seconds')
  assert.doesNotMatch(
    (await page.locator('.timestamp-result').textContent()) ?? '',
    /2019-06-09/,
  )
  await page
    .getByLabel('时间戳单位', { exact: true })
    .selectOption('milliseconds')
  await page.getByRole('button', { name: '收起时间解释' }).click()
  await page
    .getByRole('button', { name: '按时间查看 1560096000000', exact: true })
    .nth(1)
    .click()
  assert.match(
    (await page.locator('.timestamp-result').textContent()) ?? '',
    /2019-06-10/,
  )
  await page.getByRole('button', { name: '收起时间解释' }).click()
  assert.equal(
    await page.locator('.timestamp-hint').count(),
    3,
    'Manual date remains inline after closing controls',
  )
  await page
    .getByRole('button', {
      name: '按时间查看 12345678901234567890',
      exact: true,
    })
    .click()
  assert.match(
    (await page.locator('.timestamp-result').textContent()) ?? '',
    /无法转换/,
  )
  await page.getByRole('button', { name: '收起时间解释' }).click()
  await page.getByRole('button', { name: '更多操作', exact: true }).click()
  await page.keyboard.press('Escape')
  if (await page.getByRole('button', { name: '返回树形', exact: true }).count())
    await page.getByRole('button', { name: '返回树形', exact: true }).click()
  await page
    .getByRole('button', { name: /^(复制|已复制)$/, exact: true })
    .click()
  const timestampCopy = await page.evaluate(() =>
    navigator.clipboard.readText(),
  )
  assert.match(timestampCopy, /"createdAt": 1560096000000/)
  assert.match(timestampCopy, /"huge": 12345678901234567890/)
  assert.doesNotMatch(timestampCopy, /2019-|UTC/)
  await page.screenshot({ path: 'artifacts/timestamps.png' })
  console.log(
    'PASS automatic timestamps, manual inspection, units, zones and unchanged copies',
  )
  await page.goto(base + '/html')
  const levelButton = page.getByRole('button', {
    name: '展开层级',
    exact: true,
  })
  await levelButton.waitFor()
  const desktopColumn = await page.locator('.viewer-content').boundingBox()
  assert.equal(desktopColumn?.width, 960)
  await levelButton.click()
  await page.getByRole('button', { name: '展开 2 层', exact: true }).click()
  assert.equal(await page.locator('details[open]').count(), 2)
  await page.reload()
  await levelButton.waitFor()
  assert.equal(
    await page.locator('details[open]').count(),
    2,
    'Selected depth is remembered silently',
  )
  assert.equal(await page.locator('main').getByRole('status').textContent(), '')
  assert.equal(
    await page.getByLabel('默认展开层数', { exact: true }).count(),
    0,
  )
  await levelButton.click()
  await page.getByRole('button', { name: '全部折叠', exact: true }).click()
  await page.reload()
  await levelButton.waitFor()
  assert.equal(
    await page.locator('details[open]').count(),
    2,
    'Collapse does not overwrite saved depth',
  )
  const another = await context.newPage()
  await another.goto(base + '/plain')
  await another.getByRole('button', { name: '展开层级', exact: true }).waitFor()
  assert.equal(await another.locator('details[open]').count(), 2)
  await another.close()
  await page.locator('summary').first().click()
  assert.equal((await levelButton.textContent())?.trim(), '展开层级 ▾')
  await levelButton.click()
  await page.getByRole('button', { name: '展开 3 层', exact: true }).click()
  assert.equal(await page.locator('details[open]').count(), 3)
  await page.getByRole('button', { name: '更多操作', exact: true }).click()
  await page.keyboard.press('Escape')
  assert.equal(
    await page
      .getByRole('button', { name: '更多操作', exact: true })
      .getAttribute('aria-expanded'),
    'false',
  )
  await page.screenshot({ path: 'artifacts/default-depth.png' })
  await page.getByRole('button', { name: '复制', exact: true }).click()
  await page.getByRole('button', { name: '已复制', exact: true }).waitFor()
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /\n/)
  await levelButton.click()
  await page.locator('h1').click()
  assert.equal(await levelButton.getAttribute('aria-expanded'), 'false')
  const expandedBefore = await page.locator('details[open]').count()
  await page.getByRole('button', { name: '更多操作', exact: true }).click()
  await page.getByRole('button', { name: '查看原文', exact: true }).click()
  assert.equal(await levelButton.count(), 0)
  await page.waitForFunction(() => CSS.highlights.has('json-source-key'))
  assert.equal(await page.locator('pre.json-source').textContent(), source)
  await page.getByRole('button', { name: /^(复制|已复制)$/ }).click()
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    source,
  )
  await page.getByRole('button', { name: '返回树形', exact: true }).click()
  assert.equal(
    await page.evaluate(() => CSS.highlights.has('json-source-key')),
    false,
  )
  assert.equal(await page.locator('details[open]').count(), expandedBefore)
  await page.setViewportSize({ width: 360, height: 780 })
  const headerBox = await page.locator('header').boundingBox()
  assert.ok(headerBox && headerBox.height <= 50)
  assert.equal(
    (await page.locator('.viewer-content').boundingBox())?.width,
    360,
  )
  assert.equal(await search.count(), 0)
  await page.getByRole('button', { name: '搜索', exact: true }).click()
  const searchBox = await search.boundingBox()
  assert.ok(
    searchBox && searchBox.x >= 0 && searchBox.x + searchBox.width <= 360,
  )
  assert.equal(
    (await page.locator('header').boundingBox())?.height,
    headerBox.height,
  )
  await page.getByRole('button', { name: '关闭搜索' }).click()
  await page.screenshot({ path: 'artifacts/viewer-mobile.png' })
  console.log(
    'PASS silent depth persistence, temporary collapse, custom label, raw copy, menus and mobile layout',
  )
  await page.getByRole('button', { name: '更多操作', exact: true }).click()
  await page.getByRole('button', { name: '语言', exact: true }).press('Enter')
  await page
    .getByRole('button', { name: 'English', exact: true })
    .press('Enter')
  await page
    .getByRole('button', { name: 'Copy original', exact: true })
    .waitFor()
  const languageButton = page.getByRole('button', {
    name: 'Language',
    exact: true,
  })
  assert.equal(await languageButton.getAttribute('aria-expanded'), 'false')
  await page.getByRole('button', { name: 'Theme', exact: true }).click()
  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  const viewerHost = page.locator('#json-page-viewer')
  assert.equal(await viewerHost.getAttribute('data-theme'), 'dark')
  await page.reload()
  await page.getByRole('button', { name: 'More actions', exact: true }).click()
  assert.equal(await viewerHost.getAttribute('data-theme'), 'dark')
  const themedImporter = await context.newPage()
  await themedImporter.goto(`chrome-extension://${extensionId}/viewer.html`)
  await themedImporter.locator('#app[data-theme=dark]').waitFor()
  await themedImporter.close()
  await languageButton.click()
  assert.equal(
    await page
      .getByRole('button', { name: 'English', exact: true })
      .getAttribute('aria-pressed'),
    'true',
  )
  await page.getByRole('button', { name: 'Auto', exact: true }).click()
  await page.getByRole('button', { name: '复制原文', exact: true }).waitFor()
  console.log('PASS extension language and theme switching and persistence')
  assert.deepEqual(errors, [], 'No browser or React runtime errors')
  console.log('PASS screenshots saved; no runtime errors')
} finally {
  await context?.close()
  server.close()
  await rm(profile, { recursive: true, force: true })
}
