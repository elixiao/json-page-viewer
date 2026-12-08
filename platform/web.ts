import type { Platform } from './index'
export const webPlatform: Platform = {
  languages: () => navigator.languages,
  readSetting: async (key) => {
    const value = localStorage.getItem(key)
    return value === null ? undefined : (JSON.parse(value) as unknown)
  },
  writeSetting: async (key, value) => {
    localStorage.setItem(key, JSON.stringify(value))
  },
}
