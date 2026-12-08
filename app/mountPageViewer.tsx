import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { JsonViewer } from '../components/JsonViewer'
import { ThemeProvider } from '../components/ThemeProvider'
import type { Theme } from '../core/settings'
import type { JsonContainer } from '../core/types'
import { uiLanguage } from '../i18n'
import { LanguageProvider } from '../i18n/react'
import { scanInExtensionBackground } from '../platform/extensionSyntax'
import viewerCss from '../styles/viewer.css?inline'

export function mountPageViewer(
  node: JsonContainer,
  source: string,
  initialDepth: number,
  initialTheme: Theme,
): () => void {
  const { body, documentElement } = document
  const host = document.createElement('div')
  host.id = 'json-page-viewer'
  host.lang = uiLanguage()
  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = viewerCss
  const container = document.createElement('div')
  shadow.append(style, container)
  const root = createRoot(container)
  // Commit before replacing the original document.
  flushSync(() =>
    root.render(
      <LanguageProvider host={host}>
        <ThemeProvider host={host} initialTheme={initialTheme}>
          <JsonViewer
            root={node}
            source={source}
            initialDepth={initialDepth}
            scanSyntax={scanInExtensionBackground}
          />
        </ThemeProvider>
      </LanguageProvider>,
    ),
  )
  const originalNodes = [...body.childNodes]
  const originalStyle = body.getAttribute('style')
  const overscrollProperty = 'overscroll-behavior-x'
  const originalOverscroll =
    documentElement.style.getPropertyValue(overscrollProperty)
  const originalOverscrollPriority =
    documentElement.style.getPropertyPriority(overscrollProperty)
  body.replaceChildren(host)
  body.style.cssText =
    'margin:0!important;padding:0!important;display:block!important'
  documentElement.style.setProperty(overscrollProperty, 'none', 'important')
  // Chrome before 140 takes the viewport overscroll behavior from the body.
  body.style.setProperty(overscrollProperty, 'none', 'important')
  return () => {
    root.unmount()
    documentElement.style.setProperty(
      overscrollProperty,
      originalOverscroll,
      originalOverscrollPriority,
    )
    if (host.parentNode === body) {
      body.replaceChildren(...originalNodes)
      if (originalStyle === null) body.removeAttribute('style')
      else body.setAttribute('style', originalStyle)
    }
  }
}
