# JSON Page Viewer

自动美化整个页面的 JSON，兼容服务器将 JSON 标为 `text/html;charset=UTF-8` 的情况。基于 Chrome Manifest V3，使用 WXT + TypeScript + React 开发，依赖随扩展打包，本地运行。

## 特点

- **无损阅读与复制：**保留大整数、负零、指数写法、重复键和字段顺序。
- **快速定位：**搜索覆盖折叠节点和长列表，支持复制 JSONPath、jq 和 JavaScript 访问路径。
- **本机处理：**无需账号，不上传 JSON，不保存内容历史，仅保存默认展开层数。
- **两种入口：**自动格式化整页 JSON，也可粘贴、选择或拖入本地文件。

界面目前为简体中文，面向 Chrome Manifest V3。以下步骤从源码安装；仓库不预设商店下载地址。

## 环境与安装

需要 Node.js 22.16 或更新版本（建议使用受支持的 Node.js LTS），以及 `package.json` 中 `packageManager` 指定的 pnpm 版本。可参考 [pnpm 安装指南](https://pnpm.io/installation)。

```sh
pnpm install --frozen-lockfile
pnpm run build
```

1. 在 Chrome 地址栏输入 `chrome://extensions`。
2. 开启右上角的「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择 **`.output/chrome-mv3`** 文件夹。
4. 暂时停用其他 JSON 格式化插件，避免同时修改同一个页面。
5. 刷新之前打开的 JSON 页面，即可自动格式化。

如果需要打开本地 JSON 文件，请在扩展详情中开启「允许访问文件网址」。生产版更新代码后，重新执行 `pnpm run build`，在扩展管理页点击重新加载，再刷新目标页面。

## 开发与打包

```sh
pnpm run dev           # WXT 开发模式，管理开发构建及扩展重载
pnpm run build         # 生成 .output/chrome-mv3
pnpm run zip           # 生成可分发的 ZIP（不会自动发布）
pnpm run check         # 类型、规范、格式、单元测试、生产构建
pnpm run test:browser  # 构建后运行真实浏览器回归
```

Chrome 选择文件夹时如果看不到隐藏目录，可按 macOS 的 `Command + Shift + .` 显示。运行开发模式时，请使用 WXT 管理的开发构建，不要将它和生产构建混淆。

## 阅读功能

- 自动识别整页对象或数组；不只依赖 Content-Type。
- 支持 `application/json`、`+json`、`text/json`、`text/plain`、`text/html`。
- 键名、字符串、数字、布尔值和 null 的语法高亮。
- 点击三角形展开/折叠；顶部「展开层级」可选择 1–5 层、全部展开或折叠全部节点，选择层数会自动记住；全部展开和全部折叠仅影响本页；手动调整节点后显示「展开层级」。
- 每个对象或数组每批展示 200 项，点击「显示更多」继续加载。
- 默认显示树形；「复制」复制完整的两空格缩进 JSON。「⋯」提供查看原文和复制原文；原文模式可返回树形，主复制按钮复制原文。复制成功在按钮内反馈，不占用正文空间。
- 原文和编辑器都会在后台扫描语法，并给可见内容着色。[JSON 语法高亮的原理与实现](docs/json-syntax-highlighting.md)
- 宽屏默认使用居中的阅读栏，内容左对齐，长行可在栏内横向滚动。可从「⋯」开启或关闭当前预览的「全宽显示」。
- 保留大整数、负零、指数写法、重复键及字段顺序。
- 可在语言旁切换「跟随系统」「浅色」「深色」。主题立即生效，并保存在当前环境。

## 粘贴与文件入口

点击浏览器工具栏里的插件按钮，会在新标签页打开 JSON 查看器（可先在扩展菜单中固定本插件）。粘贴内容后点击“预览”，也可以点击“JSON 内容”旁的“从文件加载”，或拖放导入单个文件。

- 首页编辑器支持行号、语法高亮、括号匹配、可切换的软换行，以及按 Ctrl/Cmd+F 查找文本。编辑器在后台扫描语法，最多等待 1 秒，并只绘制可见范围附近的行号和高亮。扫描超时时仍可编辑或预览。
- 按 Ctrl/Cmd+Enter 查看或更新树形预览。「格式化」与预览使用相同的去转义规则，会将格式化后的内容写回编辑区，保留大整数及重复键。遇到语法错误时，可点击行列位置回到编辑器。
- 复用树形阅读、全文搜索、节点复制、路径、时间戳和原文视图。
- 支持 UTF-8 JSON 对象或数组，自动去除开头的 BOM；数字与重复键仍无损保留。
- 粘贴的对象或数组如果整体被转义了一次（如 `{"a":1}` 被编码为 `{\"a\":1}`），查看时会自动解码一层并提示；编辑和查看原文仍保留粘贴的文本。
- 支持最多 500 万字符、128 层嵌套、10 万节点；超过 20 MB 的文件在读取前拒绝。
- “编辑 JSON”可以修改内容或更换文件。点击“预览”返回树形视图，修改后也可点击“放弃修改”。更新预览会保留当前展开状态、搜索与阅读位置，语法错误时会留在编辑区。“清空”清除当前输入。
- 数据不上传、不保存历史；刷新或关闭标签页后丢弃。无需开启“允许访问文件网址”，也不增加权限。

## 默认展开层数

默认自动展开 3 层，根对象或根数组计为第 1 层。顶部「展开层级」可以选择 1–5 层，立即应用并静默保存，不显示保存提示，刷新和新打开的 JSON 页面会自动使用该层数。

手动展开或折叠不会改变保存的默认层数。长列表仍然每批 200 项，「显示更多」加载的新节点也遵循当前展开层数。

层数使用扩展自己的 `storage.local` 保存，不写入目标网站的存储，不保存 JSON 数据。为此新增 `storage` 权限。设置读取失败时默认使用 3 层，保存失败时保持本页可用，但该设置可能不会在下次打开时保留。

## 搜索与节点操作

- 搜索默认收起，点击工具栏“搜索”或按 Ctrl/Cmd+F 打开浮动搜索框，不增加工具栏高度。可搜索键名和值：不区分大小写、按字面文本匹配；字符串按解码后的内容搜索，数字保留原始写法。每个匹配节点计为一个结果。
- 搜索覆盖折叠节点和尚未加载的列表项。切换结果会自动展开祖先、仅显示目标所在的 200 项批次并滚动高亮该行（可通过“上一批”和“显示更多”继续浏览），同时显示路径；重复键会提示路径不唯一。
- 使用“上一个／下一个”或 Enter / Shift+Enter 切换结果，首尾循环；“清除搜索”清空关键词；Escape 或关闭按钮关闭搜索并清除高亮，保留当前展开状态。原文模式不显示搜索栏，返回树形时保留搜索。
- 节点旁的“⋯”支持复制值、容器压缩值、字符串去引号文本，以及 JSONPath、jq 和 JS 访问路径。
- 折叠节点会显示少量内容预览；复制仍包含完整内容。

## 时间戳查看

时间字段（例如 `createdAt`、`updated_at`、`timestamp`、`eventTime`）的整数值，会在原始数字旁附加可读时间，包含毫秒和 UTC 偏移。默认采用浏览器本地时区。日期注释在展开和收起时间解释时都显示；手动查看过且能成功转换的数字也会保留行内日期。

- 自动识别秒/毫秒，日期范围为 2000-01-01（含）至 2100-01-01（不含），以减少误判。
- ID、count、duration、timeout、TTL 等字段不自动注释；其他数字也可点击数字查看时间解释。
- 展开解释后可选择秒/毫秒、本地/UTC。选择仅作用于当前节点，刷新或折叠卸载该节点后重置。
- 手动查看支持 Unix 起点和负时间戳；不转换字符串、带小数/指数的数字 token、超出安全整数或 Date 范围的值，避免静默舍入。
- 时间解释只是展示注释，原文和格式化复制均保留原始数字。

## 识别与兼容边界

自动识别只读取当前主页面，不处理 iframe、接口调试面板或普通网页中的 JSON 片段。不发起 fetch，不重新请求接口，也不上传数据。

浏览器负责 gzip 解压。插件在文档解析完成后检查 DOM，只接受纯文本页面或浏览器的单个 PRE 包装，并完整校验 JSON；Chromium 原生 JSON 控件有单独兼容处理。带网页结构、非法 JSON、单一标量值保持原样。

**“原文”是浏览器解析后保留的页面文本，不是网络响应的逐字节副本。**

- `text/html` 中包含实际 HTML 标签时，通常会产生元素，插件会跳过这种页面。
- HTML 字符实体（例如 `&amp;`）可能已被浏览器解码为 `&`，无法从 DOM 区分它和原来就存在的 `&`。当前版本不能恢复这部分网络原文；仍可见的实体序列会被保守跳过。
- 浏览器也可能标准化 HTML 换行，或因服务器缺少/错误声明字符集而产生乱码；插件不能恢复原始字节。
- 如果要求任意 HTML 误标响应都能逐字节保真，需要后续设计独立的响应捕获方案；普通内容脚本没有原始导航响应体接口。
- 浏览器在插件启动前可能已经执行误标 HTML 中的脚本；插件不是阻止服务器 HTML 执行的安全工具。插件自身只用文本节点显示值，不执行 JSON 内容。
- 自动处理上限为 500 万 UTF-16 字符、128 层嵌套、10 万节点。超限保留原页面。当前没有超限手动处理入口。
- Chrome 内部页面和应用商店等受浏览器保护的页面不支持注入。

安装时 Chrome 会提示访问网站页面，因为自动识别需要在 HTTP/HTTPS 页面运行。后台仅响应工具栏按钮点击并打开独立查看页，没有账号、统计上报；仅使用 `storage` API 保存展开层数。网站开关和编辑暂不包含在此版本中。

## 代码结构与扩展方式

```text
entrypoints/
  content.tsx         WXT 内容脚本入口，识别后挂载 React
components/
  JsonViewer.tsx      视图切换、复制反馈、工具栏组合
  JsonNode.tsx        递归节点与分页展示
  Toolbar.tsx         展示操作
hooks/
  useTreeState.ts     默认层数、独立展开状态与分页
core/
  tree.ts            默认层数及展开规则
  settings.ts        扩展本地设置读写
  types.ts           只读 JSON 节点类型
  parser.ts          严格语法校验、无损语法树、处理上限
  formatter.ts       无损格式化输出
  detector.ts        文档识别与文本提取
  clipboard.ts       剪贴板及兼容回退
styles/
  viewer.css         独立样式，仅注入 Shadow DOM
 tests/
  parser.test.ts     解析与保真回归测试
  browser.ts         加载生产构建的浏览器端到端测试
wxt.config.ts        WXT、React 模块与扩展元信息
tsconfig.json        TypeScript 严格检查
eslint.config.js     TypeScript、Promise、React Hooks 规范
.prettierrc.json      统一格式
pnpm-lock.yaml       可复现安装的依赖锁文件
```

源码使用显式 `import/export`，WXT 自动生成 manifest 并打包为浏览器可执行的 JavaScript。构建产物可能包含 IIFE，这是打包器的输出形式，源码不再通过全局命名空间和手动脚本排序共享接口。

约定：

- 解析和格式化不依赖 React 或 DOM；识别只读，不修改页面。
- 节点使用只读类型与类型守卫，保留原始数字 token，不转换成 JavaScript Number。
- 开启 `strict`、`noUncheckedIndexedAccess`、未使用变量检查；使用 ESLint 和 Prettier。
- JSON 字符串作为 React 文本渲染，不使用 `dangerouslySetInnerHTML`。
- 每层默认只渲染 200 项；未展开的后代不挂载。折叠后保留分页状态。
- 样式通过 `?inline` 导入 Shadow DOM，不向普通网页注入全局样式。
- 扩展上下文失效时卸载 React 并恢复保留的页面节点。
- 搜索在首次输入关键词时建立独立索引，每次输入计算一次，覆盖完整数据树；网站设置可添加配置层及 WXT 设置页入口。

## 验证

单元测试直接运行 TypeScript 源码：

```sh
pnpm run test
```

首次运行浏览器测试前安装 Playwright 对应的 Chromium：

```sh
pnpm exec playwright install chromium
pnpm run test:browser
```

也可通过 `CHROMIUM_EXECUTABLE` 指定已有的测试 Chromium。测试使用独立临时配置，不操作日常浏览器账号或扩展；运行一个仅监听本机的临时服务并在结束时关闭。

浏览器测试加载 `.output/chrome-mv3`，检查 gzip HTML/标准 JSON/纯文本的自动展示、数字保真、两种复制、树形切换、折叠展开、450 项数组分页、普通网页/非法 JSON/HTML 标签页面保持原状、导航不重复请求。截图输出到 `artifacts/`。

参考：[WXT 内容脚本](https://wxt.dev/guide/essentials/content-scripts)、[Chrome 内容脚本](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)、[webRequest API](https://developer.chrome.com/docs/extensions/reference/api/webRequest)。

## 参与贡献与反馈

请在仓库 Issues 中反馈问题或提出建议；提交前移除 JSON 中的个人信息、密码、令牌和内部地址。请勿在公开反馈中披露可利用的漏洞细节。

## 插件与独立网站

扩展和独立网站共用一个 pnpm 项目。共享组件位于 `components/`，JSON 逻辑位于 `core/`，导入页的共享挂载逻辑位于 `app/`。

| 用途        | 开发               | 构建                 | 输出                  |
| ----------- | ------------------ | -------------------- | --------------------- |
| Chrome 扩展 | `pnpm run dev`     | `pnpm run build`     | `.output/chrome-mv3/` |
| 独立网站    | `pnpm run dev:web` | `pnpm run build:web` | `dist/web/`           |

网站构建后可通过 `pnpm run preview:web` 本地预览。将 `dist/web/` 中的全部文件部署到静态托管服务即可；资源使用相对路径，也支持子目录部署，无需后端。网站提供粘贴及文件导入；自动接管其他网页的 JSON 内容是扩展专属能力。构建产物还包含 `privacy-policy.html`，隐私联系邮箱为 elixiao@gmail.com。网站首页提供隐私政策链接，可作为扩展商店页面和开发者控制台的政策入口。

GitHub Pages 可通过 `.github/workflows/deploy-pages.yml` 自动部署此网站。首次部署前，在仓库 **Settings → Pages → Build and deployment** 中将 **Source** 设为 **GitHub Actions**；之后推送到 `main` 会触发构建和部署。政策地址为 `https://elixiao.github.io/json-page-viewer/privacy-policy.html`。

`entrypoints/` 负责扩展入口，`web/` 负责网站入口。两个入口分别注入 `platform/extension.ts` 和 `platform/web.ts`，共享界面不直接访问 Chrome API。展开层级在扩展中使用 `browser.storage.local`，网站中使用 `localStorage`；存储不可用时仍可阅读。JSON 内容不持久化。

### 国际化

共享界面通过 `i18n/index.ts` 读取语言资源，不依赖 `chrome.i18n.getMessage()`。扩展按 `getUILanguage()` 选择语言；网站按 `navigator.languages` 的顺序匹配。支持区域语言及基础语言匹配，当前中文变体回退为简体中文，未知语言回退英文。点击导入页标题旁或查看器“更多操作”菜单中的地球图标，可选择“自动 / 简体中文 / English”。切换立即生效并保存到当前环境的偏好存储，不清空编辑内容、搜索或树形状态；“自动”恢复按浏览器语言识别。已打开的其他页面在重新打开后读取新偏好。

- 唯一翻译源：`i18n/locales/<Chrome locale>/messages.json`，当前提供 `en` 和 `zh_CN`。
- 新增语言：复制 `en/messages.json` 到新目录（如 `fr/messages.json`），保留文案键及 `$1` 等占位符并翻译内容，无需修改组件或手动注册。
- 开发、测试和构建前自动生成 `i18n/catalogs.ts` 及 `public/_locales/`。这些文件不提交，也不要直接编辑。开发中新增语言目录后重新启动开发服务。
- 扩展元信息继续通过 `wxt.config.ts` 的 `__MSG_key__` 引用生成的 Chrome 资源，不维护第二份翻译。
- `t('key', ...values)` 支持类型检查与参数替换；`core/i18n.ts` 保留共享组件的兼容导出。
- `pnpm run test` 检查语言资源一致性、语言匹配及存储适配；`pnpm run check` 包含两种生产构建。
- `pnpm run test:browser` 验证扩展，`pnpm run test:web:browser` 验证网站的中英文、回退、搜索和偏好保存。两者均可通过 `CHROMIUM_EXECUTABLE` 指定测试浏览器。
