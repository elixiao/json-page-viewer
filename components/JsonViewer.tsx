import { useTranslation } from '../i18n/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { buildSearchIndex, searchIndex } from '../core/search'
import { jsonPath, resolvePath } from '../core/path'
import { copyText } from '../core/clipboard'
import { format } from '../core/formatter'
import type { JsonSyntaxScanner } from '../core/jsonSyntax'
import type { JsonContainer } from '../core/types'
import { useTreeState } from '../hooks/useTreeState'
import { useNodeMenu } from '../hooks/useNodeMenu'
import { ROOT_PATH } from '../core/tree'
import { saveExpandDepth } from '../core/settings'
import { JsonNode } from './JsonNode'
import { JsonSource } from './JsonSource'
import { Toolbar } from './Toolbar'

interface Props {
  root: JsonContainer
  source: string
  initialDepth: number
  active?: boolean
  documentBar?: ReactNode
  scanSyntax?: JsonSyntaxScanner
}

export function JsonViewer({
  root,
  source,
  initialDepth,
  active = true,
  documentBar,
  scanSyntax,
}: Props) {
  const t = useTranslation()
  const [raw, setRaw] = useState(false)
  const [wrapSource, setWrapSource] = useState(true)
  const [fullWidth, setFullWidth] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(copyTimer.current), [])
  const container = useRef<HTMLDivElement>(null)
  const cache = useMemo(
    () => ({
      root,
      formatted: undefined as string | undefined,
      index: null as ReturnType<typeof buildSearchIndex> | null,
    }),
    [root],
  )
  const byteLength = useMemo(() => {
    const bytes = new TextEncoder().encode(source).length
    return bytes < 1024
      ? `${bytes} B`
      : bytes < 1024 * 1024
        ? `${(bytes / 1024).toFixed(1)} KB`
        : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }, [source])
  const tree = useTreeState(initialDepth, setStatus)

  const depthSave = useRef<Promise<void>>(Promise.resolve())
  function changeDepth(depth: number) {
    menu.close()
    tree.applyDepth(depth)
    // Serialize writes so rapid selections persist the latest depth.
    depthSave.current = depthSave.current
      .then(() => saveExpandDepth(depth))
      .catch(() => {
        // Reading remains usable when preferences cannot be stored.
      })
  }

  async function copyToClipboard(text: string): Promise<boolean> {
    if (!container.current) return false
    const success = await copyText(text, container.current)
    setError(success ? '' : t('copyFailed'))
    setStatus(success ? t('copiedClipboard') : t('copyFailed'))
    return success
  }

  async function copy(pretty: boolean) {
    const success = await copyToClipboard(
      pretty ? (cache.formatted ??= format(cache.root)) : source,
    )
    clearTimeout(copyTimer.current)
    setCopied(success)
    if (success) copyTimer.current = setTimeout(() => setCopied(false), 2000)
  }

  const menu = useNodeMenu(root, copyToClipboard)
  const [searchOpen, setSearchOpen] = useState(false)
  const searchInput = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const results = useMemo(
    () =>
      query
        ? searchIndex((cache.index ??= buildSearchIndex(cache.root)), query)
        : [],
    [cache, query],
  )
  function closeSearch() {
    setSearchOpen(false)
    setQuery('')
    setSelection(0)
    container.current
      ?.querySelector<HTMLButtonElement>('[data-search-trigger]')
      ?.focus()
  }
  useEffect(() => {
    if (active && searchOpen && !raw)
      searchInput.current?.focus({ preventScroll: true })
  }, [active, searchOpen, raw])
  useEffect(() => {
    if (!active || raw) return
    function shortcut(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        event.key.toLowerCase() === 'f'
      ) {
        event.preventDefault()
        setSearchOpen(true)
        searchInput.current?.focus()
        searchInput.current?.select()
      }
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [active, raw])
  const [selection, setSelection] = useState(0)
  const currentSelection = Math.min(selection, Math.max(0, results.length - 1))
  const activePath = results[currentSelection]
  const resolved = activePath ? resolvePath(root, activePath) : null
  const [navigation, setNavigation] = useState(0)
  const previousRoot = useRef(root)
  const reveal = tree.reveal
  const closeMenu = menu.close
  useEffect(() => {
    if (previousRoot.current === root) return
    previousRoot.current = root
    closeMenu()
    if (activePath) {
      reveal(activePath)
      setNavigation((value) => value + 1)
    }
  }, [root, activePath, reveal, closeMenu])

  function locate(paths: readonly string[], position: number) {
    setSelection(position)
    const path = paths[position]
    if (path) {
      menu.close()
      tree.reveal(path)
      setNavigation((value) => value + 1)
    }
  }
  function search(value: string) {
    setQuery(value)
    const matches = value
      ? searchIndex((cache.index ??= buildSearchIndex(cache.root)), value)
      : []
    locate(matches, 0)
  }
  function move(direction: number) {
    if (results.length)
      locate(
        results,
        (currentSelection + direction + results.length) % results.length,
      )
  }
  useEffect(() => {
    if (!activePath || raw || container.current?.closest('[hidden]')) return
    container.current
      ?.querySelector<HTMLElement>(`[data-node-path="${activePath}"]`)
      ?.scrollIntoView({ block: 'center', inline: 'nearest' })
  }, [activePath, navigation, raw, root])

  return (
    <div
      ref={container}
      className="json-viewer"
      data-full-width={fullWidth || undefined}
    >
      {documentBar && (
        <div className="viewer-document-bar">
          <div className="viewer-column">{documentBar}</div>
        </div>
      )}
      <header className="viewer-header">
        <div className="viewer-column">
          <div className="identity">
            <h1>
              <span className="badge">{'{ }'}</span>JSON
            </h1>
            <div className="meta">
              {root.type === 'object' ? t('object') : t('array')} ·{' '}
              {t('items', root.children.length)} · {byteLength}
            </div>
          </div>
          <Toolbar
            raw={raw}
            wrapSource={wrapSource}
            onToggleSourceWrap={() => setWrapSource((value) => !value)}
            fullWidth={fullWidth}
            onToggleWidth={() => {
              menu.close()
              setFullWidth((value) => !value)
            }}
            searchOpen={searchOpen}
            onSearch={() => {
              if (searchOpen) closeSearch()
              else setSearchOpen(true)
            }}
            activeDepth={tree.activeDepth}
            customDepth={tree.customDepth}
            onActiveDepthChange={changeDepth}
            copied={copied}
            onToggle={() => {
              menu.close()
              setRaw((value) => !value)
            }}
            onExpand={() => {
              menu.close()
              tree.expand()
            }}
            onCollapse={() => {
              menu.close()
              tree.collapse()
            }}
            onCopyOriginal={() => {
              void copy(false)
            }}
            onCopyFormatted={() => {
              void copy(true)
            }}
          />
          {!raw && searchOpen && (
            <div
              className="search-bar"
              role="search"
              aria-label={t('searchJson')}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault()
                  event.stopPropagation()
                  closeSearch()
                }
              }}
            >
              <input
                ref={searchInput}
                type="search"
                aria-label={t('searchInput')}
                placeholder={t('searchInput')}
                value={query}
                onChange={(event) => search(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    move(event.shiftKey ? -1 : 1)
                  }
                }}
              />
              <span role="status">
                {query
                  ? results.length
                    ? `${currentSelection + 1} / ${results.length}`
                    : t('noMatches')
                  : t('searchAll')}
              </span>
              <button
                type="button"
                disabled={!results.length}
                onClick={() => move(-1)}
              >
                {t('previous')}
              </button>
              <button
                type="button"
                disabled={!results.length}
                onClick={() => move(1)}
              >
                {t('next')}
              </button>
              {query && (
                <button type="button" onClick={() => search('')}>
                  {t('clearSearch')}
                </button>
              )}
              <button
                type="button"
                aria-label={t('closeSearch')}
                onClick={closeSearch}
              >
                ×
              </button>
              {resolved && (
                <div className="search-path">
                  {jsonPath(resolved.segments)}
                  {resolved.ambiguous ? t('duplicatePath') : ''}
                </div>
              )}
            </div>
          )}
        </div>
      </header>
      {error && (
        <div className="error-notice" role="alert">
          <span>{error}</span>
          <button
            type="button"
            aria-label={t('closeNotice')}
            onClick={() => setError('')}
          >
            ×
          </button>
        </div>
      )}
      <main className="viewer-column viewer-content">
        <div role="status" className="sr-only">
          {status}
        </div>
        <section className="card" aria-label={t('jsonContent')}>
          <div className="tree" hidden={raw}>
            <JsonNode
              node={root}
              path={ROOT_PATH}
              tree={tree}
              menu={menu}
              activePath={activePath}
            />
          </div>
          {raw && (
            <JsonSource
              active={active}
              source={source}
              scan={scanSyntax}
              wrap={wrapSource}
            />
          )}
        </section>
      </main>
    </div>
  )
}
