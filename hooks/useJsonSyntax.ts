import { useEffect, useState } from 'react'
import type { JsonSyntaxModel, JsonSyntaxScanner } from '../core/jsonSyntax'

const HIGHLIGHT_TIMEOUT_MS = 1_000

const scanInWorker: JsonSyntaxScanner = (text, signal) =>
  new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const worker = new Worker(
      new URL('../core/jsonSyntax.worker.ts', import.meta.url),
      { type: 'module' },
    )
    signal.addEventListener(
      'abort',
      () => {
        worker.terminate()
        reject(signal.reason)
      },
      { once: true },
    )
    worker.onmessage = (event: MessageEvent<JsonSyntaxModel>) =>
      resolve(event.data)
    worker.onerror = (event) => {
      event.preventDefault()
      reject(new Error(event.message))
    }
    worker.onmessageerror = reject
    worker.postMessage(text)
  })

export function useJsonSyntax(
  text: string,
  scan: JsonSyntaxScanner = scanInWorker,
) {
  const [result, setResult] = useState<{
    text: string
    model: JsonSyntaxModel | null
  }>()
  const supported =
    (scan !== scanInWorker || typeof Worker !== 'undefined') &&
    typeof Highlight !== 'undefined' &&
    typeof StaticRange !== 'undefined' &&
    !!CSS.highlights

  useEffect(() => {
    if (!supported) return
    const controller = new AbortController()
    const deadline = performance.now() + HIGHLIGHT_TIMEOUT_MS
    const timeout = window.setTimeout(() => finish(null), HIGHLIGHT_TIMEOUT_MS)
    function stop() {
      window.clearTimeout(timeout)
      controller.abort()
    }
    function finish(model: JsonSyntaxModel | null) {
      if (controller.signal.aborted) return
      stop()
      setResult({ text, model: performance.now() < deadline ? model : null })
    }
    void scan(text, controller.signal).then(finish, () => finish(null))
    return stop
  }, [text, scan, supported])

  const current = result?.text === text ? result : undefined
  return {
    model: current?.model,
    paused: !supported || current?.model === null,
    lineCount: result?.model?.lineStarts.length ?? 1,
  }
}
