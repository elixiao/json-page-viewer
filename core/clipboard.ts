/** Keep the fallback inside the viewer's ShadowRoot so focus/selection works. */
export async function copyText(
  text: string,
  container: HTMLElement,
): Promise<boolean> {
  const doc = container.ownerDocument
  try {
    const clipboard = doc.defaultView?.navigator.clipboard
    if (clipboard) {
      await clipboard.writeText(text)
      return true
    }
  } catch {
    /* HTTP or browser permissions may require the legacy fallback. */
  }
  const focused =
    container.getRootNode() instanceof ShadowRoot
      ? (container.getRootNode() as ShadowRoot).activeElement
      : doc.activeElement
  const field = doc.createElement('textarea')
  field.value = text
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
  container.append(field)
  try {
    field.focus()
    field.select()
    return doc.execCommand('copy')
  } catch {
    return false
  } finally {
    field.remove()
    if (focused instanceof HTMLElement) focused.focus()
  }
}
