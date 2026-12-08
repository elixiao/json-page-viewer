# JSON Page Viewer

[English](README.md) · [打开网页版](https://elixiao.github.io/json-page-viewer/)

Chrome 扩展，自动将整页 JSON 对象或数组显示为可搜索的树形视图，也支持服务器标为纯文本或 HTML 的 JSON。

- **快速定位**折叠节点和长列表中的匹配项，支持搜索键名和值。
- **无损复制**原文、格式化 JSON 或节点值，也可复制 JSONPath、jq 和 JavaScript 访问路径。格式化保留大整数、数字写法、重复键和字段顺序。
- 在扩展工具栏或网页版**粘贴 JSON 或打开文件**。两者均在本机处理 JSON，不保存内容历史。

## 从源码安装

需要 Chrome 114+、Node.js 22.16+ 以及 [package.json](package.json) 中指定版本的 pnpm。

```sh
pnpm install --frozen-lockfile
pnpm run build
```

1. 打开 `chrome://extensions`，开启**开发者模式**。
2. 点击**加载已解压的扩展程序**，选择 `.output/chrome-mv3`。
3. 打开或刷新 JSON 页面。若要自动格式化 `file://` 页面，请在扩展详情中开启**允许访问文件网址**。

## 开发

- 扩展使用 `pnpm run dev` 开发，使用 `pnpm run zip` 打包。
- 网页版使用 `pnpm run dev:web` 开发，使用 `pnpm run build:web` 构建到 `dist/web/`。
- 运行 `pnpm run check` 执行代码规范、类型和格式检查、单元测试及两种构建。

[使用指南](docs/usage.md) · [开发与部署](docs/development.md) · [隐私政策](docs/privacy-policy-zh_CN.md) · [反馈问题](https://github.com/elixiao/json-page-viewer/issues)
