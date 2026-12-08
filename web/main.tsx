import { configurePlatform } from '../platform'
import { webPlatform } from '../platform/web'
import { initializeLanguage } from '../i18n'
import { mountImportViewer } from '../app/mountImportViewer'

configurePlatform(webPlatform)
initializeLanguage(webPlatform.languages())
void mountImportViewer()
