import { browser } from 'wxt/browser'
import type { Platform } from './index'
export const extensionPlatform: Platform = {
  languages: () => [browser.i18n.getUILanguage()],
  readSetting: async (key) => (await browser.storage.local.get(key))[key],
  writeSetting: async (key, value) => {
    await browser.storage.local.set({ [key]: value })
  },
}
