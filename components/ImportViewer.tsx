import { ViewerPreferences } from './ViewerPreferences'
import { useTranslation } from '../i18n/react'
import { useLayoutEffect, useRef, useState } from 'react'
import { parse, JsonSyntaxError, LIMITS } from '../core/parser'
import { editorPosition } from '../core/editor'
import { format } from '../core/formatter'
import { parsePastedJson } from '../core/pastedJson'
import type { JsonContainer } from '../core/types'
import { JsonViewer } from './JsonViewer'
import { JsonEditor, revealEditorRange } from './JsonEditor'

interface DocumentData {
  source: string
  root: JsonContainer
  unescaped: boolean
  fileName?: string
  id: number
}

export function ImportViewer({ initialDepth }: { initialDepth: number }) {
  const t = useTranslation()
  const [input, setInput] = useState('')
  const [document, setDocument] = useState<DocumentData | null>(null)
  const [editing, setEditing] = useState(true)
  const editor = useRef<HTMLTextAreaElement>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  const readingPosition = useRef({ x: 0, y: 0 })
  const nextDocument = useRef(0)
  const [error, setError] = useState<{
    message: string
    position?: ReturnType<typeof editorPosition>
  } | null>(null)
  const [formatUnescaped, setFormatUnescaped] = useState(false)
  const [busy, setBusy] = useState(false)
  const request = useRef(0)
  const canPreview = !busy && /\S/.test(input)
  const hasChanges =
    document !== null && input.replace(/^\uFEFF/, '') !== document.source
  const canReturn = document !== null && !hasChanges

  function reportError(cause: unknown, text: string) {
    setFormatUnescaped(false)
    setError({
      message: cause instanceof Error ? cause.message : t('readJsonFailed'),
      position:
        cause instanceof JsonSyntaxError
          ? editorPosition(
              text,
              cause.offset + Number(text.startsWith('\uFEFF')),
            )
          : undefined,
    })
  }

  function updateInput(value: string, unescaped = false) {
    request.current++
    setBusy(false)
    setInput(value)
    setError(null)
    setFormatUnescaped(unescaped)
  }

  function previewInput() {
    if (canReturn) returnToPreview()
    else if (canPreview) open(input, document?.fileName)
  }

  function formatInput() {
    if (!canPreview) return
    try {
      const { root, unescaped } = parsePastedJson(input.replace(/^\uFEFF/, ''))
      const formatted = format(root)
      if (formatted.length > LIMITS.maxChars)
        throw new RangeError(t('charLimit'))
      updateInput(formatted, unescaped)
      editor.current?.focus({ preventScroll: true })
    } catch (cause) {
      reportError(cause, input)
    }
  }

  useLayoutEffect(() => {
    if (editing) {
      if (document) editor.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    } else {
      editButton.current?.focus({ preventScroll: true })
      window.scrollTo(readingPosition.current.x, readingPosition.current.y)
    }
  }, [editing, document])

  function edit() {
    readingPosition.current = { x: window.scrollX, y: window.scrollY }
    setEditing(true)
  }

  function returnToPreview() {
    if (!document) return
    updateInput(document.source)
    setEditing(false)
  }

  function open(source: string, fileName?: string, newDocument = false) {
    try {
      // UTF-8 files may carry a BOM; it is not part of the JSON document.
      const text = source.replace(/^\uFEFF/, '')
      if (newDocument) {
        // Validate before replacing the current reading session.
        const root = parse(text)
        readingPosition.current = { x: 0, y: 0 }
        setDocument({
          source: text,
          root,
          unescaped: false,
          fileName,
          id: ++nextDocument.current,
        })
      } else if (!document || text !== document.source) {
        setDocument({
          source: text,
          ...parsePastedJson(text),
          fileName,
          id: document?.id ?? ++nextDocument.current,
        })
      }
      setEditing(false)
      setError(null)
      setFormatUnescaped(false)
    } catch (cause) {
      reportError(cause, source)
    }
  }

  async function readFiles(files: FileList | null) {
    if (!files?.length) return
    const version = ++request.current
    setBusy(false)
    setFormatUnescaped(false)
    if (files.length !== 1) {
      setError({ message: t('oneFile') })
      return
    }
    const file = files[0]
    if (!file) return
    // Refuse oversized files before allocating their decoded contents.
    if (file.size > LIMITS.maxChars * 4) {
      setError({ message: t('fileTooLarge') })
      return
    }
    setBusy(true)
    setError(null)
    try {
      const text = await file.text()
      if (version !== request.current) return
      setInput(text)
      open(text, file.name, true)
    } catch {
      if (version === request.current)
        setError({ message: t('fileReadFailed') })
    } finally {
      if (version === request.current) setBusy(false)
    }
  }

  return (
    <>
      {document && (
        <div hidden={editing}>
          <JsonViewer
            key={document.id}
            root={document.root}
            source={document.source}
            initialDepth={initialDepth}
            active={!editing}
            documentBar={
              <>
                <button
                  ref={editButton}
                  type="button"
                  className="edit-json-button"
                  onClick={edit}
                >
                  <svg
                    aria-hidden="true"
                    focusable="false"
                    viewBox="0 0 24 24"
                  >
                    <path d="M19 12H5m7 7-7-7 7-7" />
                  </svg>
                  {t('editJson')}
                </button>
                {document.fileName && <span>{document.fileName}</span>}
                {document.unescaped && (
                  <span className="hint" role="status">
                    {t('unescapedPastedJson')}
                  </span>
                )}
                <span className="hint">{t('localOnly')}</span>
                <ViewerPreferences />
              </>
            }
          />
        </div>
      )}
      <main
        hidden={!editing}
        className="import-page"
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes('Files')) event.preventDefault()
        }}
        onDrop={(event) => {
          if (!event.dataTransfer.files.length) return
          event.preventDefault()
          void readFiles(event.dataTransfer.files)
        }}
      >
        <div className="import-heading">
          <h1>{document ? t('editJson') : t('viewerTitle')}</h1>
          <ViewerPreferences />
        </div>
        <p className="hint">{t('importHint')}</p>
        <JsonEditor
          active={editing}
          editor={editor}
          value={input}
          invalid={Boolean(error?.position)}
          onChange={updateInput}
          onPreview={previewInput}
          onLoadFiles={readFiles}
        />
        {error && (
          <div id="json-input-error" role="alert" className="import-error">
            <span>{error.message}</span>
            {error.position && (
              <button
                type="button"
                onClick={() => {
                  if (editor.current && error.position)
                    revealEditorRange(editor.current, error.position.offset)
                }}
              >
                {t(
                  'editorJumpToError',
                  error.position.line,
                  error.position.column,
                )}
              </button>
            )}
          </div>
        )}
        <div className="import-actions">
          <button
            type="button"
            className="import-primary"
            disabled={!canReturn && !canPreview}
            onClick={previewInput}
            aria-keyshortcuts="Control+Enter Meta+Enter"
            title="⌘ / Ctrl + Enter"
          >
            {t('editorPreview')}
            <kbd aria-hidden="true">Ctrl/⌘ ↵</kbd>
          </button>
          <button type="button" disabled={!canPreview} onClick={formatInput}>
            {t('editorFormat')}
          </button>
          <button
            type="button"
            disabled={!input && !busy}
            onClick={() => updateInput('')}
          >
            {t('clear')}
          </button>
          {hasChanges && (
            <button type="button" onClick={returnToPreview}>
              {t('discardChanges')}
            </button>
          )}
          <span className="hint" role="status">
            {formatUnescaped ? t('unescapedPastedJson') : ''}
          </span>
        </div>
        {busy && <p role="status">{t('readingFile')}</p>}
      </main>
    </>
  )
}
