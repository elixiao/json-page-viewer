import { LanguageProvider } from '../i18n/react'
import { loadLanguagePreference } from '../i18n/preferences'
import { t, uiLanguage } from '../core/i18n'
import { createRoot } from 'react-dom/client'
import { ImportViewer } from '../components/ImportViewer'
import { ThemeProvider } from '../components/ThemeProvider'
import { loadExpandDepth, loadTheme } from '../core/settings'
import viewerCss from '../styles/viewer.css?inline'
import importCss from '../styles/import.css?inline'

export async function mountImportViewer() {
  const [, initialDepth, initialTheme] = await Promise.all([
    loadLanguagePreference(),
    loadExpandDepth(),
    loadTheme(),
  ])
  document.title = t('viewerTitle')
  document.documentElement.lang = uiLanguage()
  const host = document.getElementById('app')
  if (!host) return
  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = viewerCss + importCss
  const container = document.createElement('div')
  shadow.append(style, container)
  createRoot(container).render(
    <LanguageProvider host={host} updateTitle>
      <ThemeProvider host={host} initialTheme={initialTheme}>
        <ImportViewer initialDepth={initialDepth} />
      </ThemeProvider>
    </LanguageProvider>,
  )
}
