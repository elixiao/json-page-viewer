import { configurePlatform } from '../../platform'
import { extensionPlatform } from '../../platform/extension'
import { initializeLanguage } from '../../i18n'
import { mountImportViewer } from '../../app/mountImportViewer'

configurePlatform(extensionPlatform)
initializeLanguage(extensionPlatform.languages())
void mountImportViewer()
