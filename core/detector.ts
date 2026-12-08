const CONTENT_TYPES = new Set([
  'application/json',
  'text/json',
  'text/plain',
  'text/html',
  '',
])

/** Inspect only; never flatten a real web page into a potential JSON snippet. */
export function extract(doc: Document): string | null {
  const { body, contentType } = doc
  if (
    !body ||
    (!CONTENT_TYPES.has(contentType) && !contentType.endsWith('+json'))
  )
    return null
  if (doc.head && [...doc.head.children].some((el) => el.tagName !== 'META'))
    return null
  const elements = [...body.children].filter((el) => {
    // Chromium places its native formatter control beside PRE on JSON responses.
    return !(
      (contentType === 'application/json' ||
        contentType === 'text/json' ||
        contentType.endsWith('+json')) &&
      el.tagName === 'DIV' &&
      el.className === 'json-formatter-container' &&
      !el.textContent
    )
  })
  let container: Element = body
  if (elements.length) {
    const only = elements[0]
    if (
      elements.length !== 1 ||
      !only ||
      only.tagName !== 'PRE' ||
      only.children.length
    )
      return null
    if (
      [...body.childNodes].some(
        (node) => node.nodeType === 3 && node.textContent?.trim(),
      )
    )
      return null
    container = only
  }
  if ([...container.childNodes].some((node) => node.nodeType !== 3)) return null
  const source = container.textContent ?? ''
  if (!/^[\x20\t\r\n]*[{[]/.test(source)) return null
  // Already decoded HTML entities cannot be recovered from DOM (see docs/usage.md).
  if (
    contentType === 'text/html' &&
    /&(?:#\d+|#x[\da-f]+|[a-z][\da-z]*);/i.test(source)
  )
    return null
  return source
}
