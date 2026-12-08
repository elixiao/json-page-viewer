# Chrome Web Store 上架文案草稿

提交前将隐私政策部署到公开 HTTPS 地址，并填写实际政策链接。商店控制台字段可能随控制台更新而变化；本文件提供可复制的文案。

## 中文（简体）

**名称**

JSON Page Viewer

**简短说明（132 字符以内）**

自动识别并美化 JSON 页面；支持搜索、无损复制，以及粘贴或导入本地 JSON。

**详细说明**

在浏览器中清晰阅读 JSON。扩展会识别对象或数组形式的 JSON 页面，并保留大整数、重复键和原始数字写法。

- 树形浏览、折叠展开、全文搜索和分页查看
- 复制格式化 JSON、原文、JSONPath、jq 或 JavaScript 访问路径
- 点击工具栏按钮，在新标签页粘贴 JSON 或导入本地文件
- 可选择界面语言、主题和默认展开层数
- JSON 在本机处理；不上传内容、不保存内容历史

扩展需要在网页上运行，以检测 JSON 页面。它只处理可识别的 JSON，不读取网站存储，也不会重新请求页面数据。访问本地文件 URL 需要在 Chrome 扩展设置中手动开启。

**单一用途**

识别并在浏览器中展示 JSON 页面，提供本地 JSON 文本和文件的查看入口。

**隐私政策网址**

https://elixiao.github.io/json-page-viewer/privacy-policy.html

**支持邮箱**

elixiao@gmail.com

**支持页面（可选）**

https://github.com/elixiao/json-page-viewer/issues

## English

**Name**

JSON Page Viewer

**Short description (132 characters maximum)**

Format JSON pages automatically. Search, copy losslessly, or view JSON by pasting text or loading a local file.

**Description**

Read JSON clearly in your browser. The extension detects JSON pages containing an object or array and preserves large integers, duplicate keys, and original number notation.

- Browse a tree with expand and collapse, full-text search, and pagination
- Copy formatted JSON, source text, JSONPath, jq, or JavaScript access paths
- Open the toolbar button to paste JSON or load a local file in a new tab
- Choose the interface language, theme, and default expansion depth
- JSON is processed locally; content is not uploaded or kept in history

The extension needs to run on webpages to detect JSON pages. It processes only recognized JSON, does not read website storage, and does not request page data again. Access to local file URLs must be enabled manually in Chrome's extension settings.

**Single purpose**

Detect and display JSON pages in the browser, and provide a viewer for local JSON text and files.

**Privacy policy URL**

https://elixiao.github.io/json-page-viewer/privacy-policy.html

**Support email**

elixiao@gmail.com

**Support page (optional)**

https://github.com/elixiao/json-page-viewer/issues

## 上架素材清单

- 商店图标：可使用 `public/icon/128.png`。
- 截图：至少上传 1 张，建议 1280×800；展示实际扩展界面和典型 JSON 数据，避免真实敏感信息。
- 网站与支持链接：填写公开可访问的产品页或问题反馈页。
- 隐私页：部署 `privacy-policy-zh_CN.md` 和 `privacy-policy-en.md`，将实际 HTTPS 地址填入控制台。
- 隐私申报：声明扩展会本机处理网页内容及用户提供内容，并只在本地保存偏好设置；与这里的政策和扩展实际行为保持一致。
