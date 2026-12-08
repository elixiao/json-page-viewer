import { browser } from 'wxt/browser'
import { scanJsonSyntax, type JsonSyntaxScanner } from '../core/jsonSyntax'
import { LIMITS } from '../core/parser'

const scanMessage = 'scan-json-syntax'

interface SyntaxReply {
  lineStarts: number[]
  tokens: number[]
}

export const scanInExtensionBackground: JsonSyntaxScanner = async (
  text,
  signal,
) => {
  const reply = (await browser.runtime.sendMessage({
    type: scanMessage,
    text,
  })) as SyntaxReply
  signal.throwIfAborted()
  return {
    lineStarts: Uint32Array.from(reply.lineStarts),
    tokens: Uint32Array.from(reply.tokens),
  }
}

export function handleSyntaxRequest(message: unknown): SyntaxReply | undefined {
  if (
    typeof message !== 'object' ||
    message === null ||
    !('type' in message) ||
    message.type !== scanMessage ||
    !('text' in message) ||
    typeof message.text !== 'string' ||
    message.text.length > LIMITS.maxChars
  )
    return

  const { lineStarts, tokens } = scanJsonSyntax(message.text)
  // Chrome extension messaging uses JSON, while a dedicated Worker can transfer buffers.
  return { lineStarts: Array.from(lineStarts), tokens: Array.from(tokens) }
}
