import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react'
import { editorPosition, findEditorMatch } from '../core/editor'
import { useJsonSyntax } from '../hooks/useJsonSyntax'
import { useTranslation } from '../i18n/react'
import { EditorPaint } from './EditorPaint'

export function revealEditorRange(
  area: HTMLTextAreaElement,
  from: number,
  to = from,
  focus = true,
) {
  if (focus) area.focus({ preventScroll: true })
  area.setSelectionRange(from, to)

  const code = area.parentElement?.querySelector('.json-editor-code')
  const text = code?.firstChild
  if (code && text instanceof Text) {
    const range = area.ownerDocument.createRange()
    range.setStart(text, from)
    range.collapse(true)
    const rect = range.getBoundingClientRect()
    const layer = code.getBoundingClientRect()
    const top = rect.top - layer.top
    const left = rect.left - layer.left
    if (
      top < area.scrollTop + 12 ||
      rect.bottom - layer.top > area.scrollTop + area.clientHeight - 12
    )
      area.scrollTop = top - area.clientHeight / 3
    const inset = Number.parseFloat(getComputedStyle(area).paddingLeft)
    if (
      left < area.scrollLeft + inset ||
      rect.right - layer.left > area.scrollLeft + area.clientWidth - 12
    )
      area.scrollLeft = left - area.clientWidth / 2
  } else {
    // The native editor is visible while decoration is pending or unavailable.
    const { line, column } = editorPosition(area.value, from)
    const style = getComputedStyle(area)
    const lineHeight = Number.parseFloat(style.lineHeight)
    const canvas = area.ownerDocument.createElement('canvas').getContext('2d')
    if (canvas) canvas.font = `${style.fontSize} ${style.fontFamily}`
    const glyphWidth = canvas?.measureText('0').width ?? 8
    const wrapWidth = Math.max(
      1,
      Math.floor(
        (area.clientWidth -
          Number.parseFloat(style.paddingLeft) -
          Number.parseFloat(style.paddingRight)) /
          glyphWidth,
      ),
    )
    const x = (column - 1) * glyphWidth
    let visualLine = line - 1
    if (area.wrap !== 'off') {
      const lines = area.value
      let start = 0
      let end = lines.indexOf('\n', start)
      while (end !== -1 && end < from) {
        visualLine += Math.max(0, Math.ceil((end - start) / wrapWidth) - 1)
        start = end + 1
        end = lines.indexOf('\n', start)
      }
      visualLine += Math.floor((column - 1) / wrapWidth)
    } else {
      area.scrollLeft = Math.max(0, x - area.clientWidth / 2)
    }
    area.scrollTop = Math.max(
      0,
      visualLine * lineHeight - area.clientHeight / 3,
    )
  }
}

interface Props {
  active: boolean
  editor: RefObject<HTMLTextAreaElement | null>
  value: string
  invalid: boolean
  onChange: (value: string) => void
  onPreview: () => void
  onLoadFiles: (files: FileList | null) => void
}

export function JsonEditor({
  active,
  editor,
  value,
  invalid,
  onChange,
  onPreview,
  onLoadFiles,
}: Props) {
  const t = useTranslation()
  const text = useMemo(() => value.replace(/\r\n?/g, '\n'), [value])
  const { model, paused, lineCount } = useJsonSyntax(text)
  const gutter = Math.max(4, String(lineCount).length + 1)
  const [paintUnavailable, setPaintUnavailable] = useState(false)
  const [forceWrap, setForceWrap] = useState<boolean>()
  const wrap = forceWrap ?? !paused
  const [cursor, setCursor] = useState(-1)
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const [noMatch, setNoMatch] = useState(false)
  const [match, setMatch] = useState<{ from: number; to: number } | null>(null)
  const searchInput = useRef<HTMLInputElement>(null)

  function trackSelection(area: HTMLTextAreaElement) {
    const { selectionStart, selectionEnd } = area
    setCursor(selectionStart === selectionEnd ? selectionStart : -1)
  }

  useLayoutEffect(() => {
    if (searching) searchInput.current?.focus()
  }, [searching])

  function openSearch() {
    if (searching) searchInput.current?.focus()
    else setSearching(true)
  }

  function closeSearch() {
    setSearching(false)
    setMatch(null)
    editor.current?.focus({ preventScroll: true })
  }

  function search(backwards = false) {
    const area = editor.current
    if (!area || !query) return
    const previous =
      match &&
      area.selectionStart === match.from &&
      area.selectionEnd === match.to
        ? match
        : null
    const start = previous?.from ?? area.selectionStart
    const end = previous?.to ?? area.selectionStart
    const from = findEditorMatch(area.value, query, start, end, backwards)
    setNoMatch(from === -1)
    setMatch(from < 0 ? null : { from, to: from + query.length })
    if (from >= 0) revealEditorRange(area, from, from + query.length, !model)
  }

  return (
    <section
      className="json-editor"
      aria-label={t('jsonContent')}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return
        if (
          (event.metaKey || event.ctrlKey) &&
          event.key.toLowerCase() === 'f'
        ) {
          event.preventDefault()
          event.stopPropagation()
          openSearch()
        } else if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
          event.preventDefault()
          onPreview()
        } else if (event.key === 'Escape' && searching) {
          event.preventDefault()
          closeSearch()
        }
      }}
    >
      <div className="json-editor-tools">
        <div>
          <label className="json-editor-label" htmlFor="json-input">
            {t('jsonContent')}
          </label>
          <label className="json-editor-file">
            <input
              className="sr-only"
              type="file"
              accept=".json,.txt,application/json,text/plain"
              onChange={(event) => {
                const input = event.currentTarget
                onLoadFiles(input.files)
                input.value = ''
              }}
            />
            <span>{t('editorLoadFile')}</span>
          </label>
        </div>
        <div>
          <button
            type="button"
            aria-pressed={wrap}
            onClick={() => setForceWrap(!wrap)}
          >
            {t('editorWrap')}
          </button>
          <button
            type="button"
            onClick={() => (searching ? closeSearch() : openSearch())}
            aria-expanded={searching}
          >
            {t('editorFind')}
          </button>
        </div>
      </div>
      {searching && (
        <form
          className="json-editor-search"
          onSubmit={(event) => {
            event.preventDefault()
            search()
          }}
        >
          <input
            ref={searchInput}
            type="search"
            aria-label={t('editorFind')}
            placeholder={t('editorFindPlaceholder')}
            value={query}
            onChange={(event) => {
              setQuery(event.currentTarget.value)
              setNoMatch(false)
              setMatch(null)
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
              event.preventDefault()
              if (!event.ctrlKey && !event.metaKey) search(event.shiftKey)
            }}
          />
          <button type="button" disabled={!query} onClick={() => search(true)}>
            {t('editorFindPrevious')}
          </button>
          <button type="submit" disabled={!query}>
            {t('editorFindNext')}
          </button>
          <button type="button" onClick={closeSearch}>
            {t('editorFindClose')}
          </button>
          {noMatch && (
            <span role="status" className="hint">
              {t('editorFindEmpty')}
            </span>
          )}
        </form>
      )}
      <div
        className={`json-editor-surface${model ? ' decorated' : ''}${wrap ? ' wrapped' : ''}`}
        style={{ '--gutter': paused ? '0px' : `${gutter}ch` } as CSSProperties}
      >
        {active && model && (
          <EditorPaint
            editor={editor}
            text={text}
            model={model}
            wrap={wrap}
            cursor={cursor}
            match={match}
            onUnavailable={setPaintUnavailable}
          />
        )}
        <textarea
          ref={editor}
          id="json-input"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? 'json-input-error' : undefined}
          value={value}
          wrap={wrap ? 'soft' : 'off'}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          placeholder={'{ "hello": "world" }'}
          onSelect={(event) => trackSelection(event.currentTarget)}
          onKeyUp={(event) => trackSelection(event.currentTarget)}
          onClick={(event) => trackSelection(event.currentTarget)}
          onChange={(event) => {
            setMatch(null)
            setNoMatch(false)
            setCursor(event.currentTarget.selectionStart)
            onChange(event.currentTarget.value)
          }}
        />
      </div>
      {(paused || (model && paintUnavailable)) && (
        <p className="hint json-editor-status" role="status">
          {t('editorDecorationPaused')}
        </p>
      )}
    </section>
  )
}
