import { loadLanguagePreference } from '../i18n/preferences'
import { configurePlatform } from '../platform'
import { extensionPlatform } from '../platform/extension'
import { initializeLanguage } from '../i18n'
import { defineContentScript } from 'wxt/utils/define-content-script'
import { extract } from '../core/detector'
import { parse } from '../core/parser'
import { loadExpandDepth, loadTheme } from '../core/settings'

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*', 'file:///*'],
  runAt: 'document_end',
  allFrames: false,
  async main(ctx) {
    configurePlatform(extensionPlatform)
    initializeLanguage(extensionPlatform.languages())
    let source = extract(document)
    if (
      source === null &&
      document.contentType === 'text/html' &&
      document.readyState !== 'complete' &&
      !ctx.isInvalid
    ) {
      await new Promise<void>((resolve) => {
        const stopWaiting = ctx.onInvalidated(resolve)
        ctx.addEventListener(
          window,
          'load',
          () => {
            stopWaiting()
            // Let the page's other load handlers finish updating the DOM.
            setTimeout(resolve, 0)
          },
          { once: true },
        )
      })
      if (ctx.isInvalid) return
      source = extract(document)
    }
    if (source === null) {
      return
    }
    try {
      const node = parse(source)
      const [, initialDepth, initialTheme] = await Promise.all([
        loadLanguagePreference(),
        loadExpandDepth(),
        loadTheme(),
      ])
      // React DOM initialization expects HTML elements with a style property.
      const { mountPageViewer } = await import('../app/mountPageViewer')
      if (ctx.isInvalid) {
        return
      }
      ctx.onInvalidated(
        mountPageViewer(node, source, initialDepth, initialTheme),
      )
    } catch (error) {
      if (!(error instanceof SyntaxError || error instanceof RangeError))
        console.warn('JSON Page Viewer:', error)
    }
  },
})
