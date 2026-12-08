# 开发与部署

## 本地构建

按 [README](../README.zh-CN.md) 安装依赖。Chrome 扩展使用 WXT，网页版使用 Vite。

- 扩展使用 `pnpm run dev` 启动开发。`pnpm run build` 生成 `.output/chrome-mv3/`，`pnpm run zip` 生成可分发的 ZIP。
- 更新已加载的生产构建时，重新构建后在 `chrome://extensions` 中重新加载扩展，再刷新目标页面。macOS 的文件夹选择器可按 `Cmd+Shift+.` 显示 `.output`。
- 网页版使用 `pnpm run dev:web` 开发。`pnpm run build:web` 输出到 `dist/web/`，`pnpm run preview:web` 可本地预览该构建。

## 代码入口

- [扩展入口](../entrypoints/)负责整页检测、后台任务和工具栏打开的导入页。[网页版入口](../web/)只挂载导入页。
- [共享界面](../components/)和[挂载逻辑](../app/)复用[解析、格式化、搜索与检测逻辑](../core/)。解析器保留原始数字写法和重复键，扩展的整页视图挂载在 Shadow DOM 中。
- [平台适配](../platform/)提供偏好读写和语言检测。扩展使用 `browser.storage.local`，网页版使用 `localStorage`，两者均仅保存偏好设置。

## 新增界面语言

1. 在 [i18n/locales](../i18n/locales/) 中复制 `en/messages.json` 到新语言目录，例如 `fr/messages.json`，翻译 `message` 的内容，保留键和 `$1` 等占位符。
2. 重启正在运行的开发服务。[生成脚本](../scripts/generate-locales.mjs)会在安装、开发、测试和构建前更新 `i18n/catalogs.ts` 和 `public/_locales/`。翻译改动应直接提交到 `i18n/locales/`。
3. 运行 `pnpm run test` 验证文案键、占位符和语言匹配。

界面和 [WXT 扩展元信息](../wxt.config.ts)共用同一套翻译源。自动模式取扩展的 `getUILanguage()` 或网页版的 `navigator.languages`，在每个候选语言中先匹配完整语言标签，再匹配基础语言。未匹配到支持的语言时使用英文，未单独支持的中文变体回退到简体中文。

## 浏览器验证

`pnpm run check` 运行类型、代码规范和格式检查、单元测试以及两种构建。浏览器测试先构建对应产物，再通过 Playwright 启动 Chromium。

```sh
pnpm exec playwright install chromium
pnpm run test:browser
pnpm run test:web:browser
```

两个命令都可用 `CHROMIUM_EXECUTABLE` 指定本地 Chromium。扩展测试使用临时浏览器配置和仅本机访问的测试服务，截图写入 `artifacts/`。自动检查的完整命令见 [CI 工作流](../.github/workflows/ci.yml)。

## 发布网页版

静态托管时部署 `dist/web/` 中的全部文件。构建产物使用相对资源路径，可部署到子目录，包含 `privacy-policy.html`。

首次用 GitHub Pages 部署时，在仓库的 **Settings → Pages** 中，进入 **Build and deployment**，将 **Source** 设为 **GitHub Actions**。[GitHub Pages 设置说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-with-a-custom-github-actions-workflow)

[部署工作流](../.github/workflows/deploy-pages.yml)在推送到 `main` 时运行，也可手动触发。发布 Chrome 扩展所需的素材和隐私政策地址见[商店上架文档](chrome-web-store-listing.md)。
