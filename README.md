# JSON Page Viewer

[简体中文](README.zh-CN.md) · [Open web viewer](https://elixiao.github.io/json-page-viewer/)

A Chrome extension that turns full-page JSON objects and arrays into a searchable tree, even when the server labels them as plain text or HTML.

- **Search** keys and values, including collapsed nodes and items in long lists.
- **Copy** source text, formatted JSON, values, or paths in JSONPath, jq, and JavaScript. Formatting preserves large integers, number notation, duplicate keys, and field order.
- **Paste JSON or open a file** from the extension toolbar or in the web viewer. Both process JSON locally and keep no content history.

## Install from source

Requires Chrome 114+, Node.js 22.16+, and the pnpm version in [package.json](package.json).

```sh
pnpm install --frozen-lockfile
pnpm run build
```

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select `.output/chrome-mv3`.
3. Open or refresh a JSON page. To auto-format `file://` pages, enable **Allow access to file URLs** in the extension details.

## Development

- Extension: `pnpm run dev` for development, `pnpm run zip` to package it.
- Web viewer: `pnpm run dev:web` for development, `pnpm run build:web` to build into `dist/web/`.
- Run `pnpm run check` for linting, type and format checks, unit tests, and both builds.

[Usage guide (Chinese)](docs/usage.md) · [Development guide (Chinese)](docs/development.md) · [Privacy policy](docs/privacy-policy-en.md) · [Report an issue](https://github.com/elixiao/json-page-viewer/issues)
