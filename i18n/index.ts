import english from './locales/en/messages.json'

import { catalogs } from './catalogs'
export type MessageKey = keyof typeof english
let language = 'en'
let preference = 'auto'
const listeners = new Set<() => void>()
export const languageOptions = Object.keys(catalogs)
export function languagePreference(): string {
  return preference
}
export function subscribeLanguage(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export function selectLanguage(
  value: string,
  automatic: readonly string[],
): void {
  preference = value === 'auto' || catalogs[value] ? value : 'auto'
  initializeLanguage(preference === 'auto' ? automatic : [preference])
  listeners.forEach((listener) => listener())
}

/** Resolve exact locale first, then base language; unsupported languages use English. */
export function initializeLanguage(preferences: readonly string[]): void {
  language = 'en'
  for (const preference of preferences) {
    const normalized = preference.replaceAll('_', '-').toLowerCase()
    const match =
      Object.keys(catalogs).find((key) => key === normalized) ??
      Object.keys(catalogs).find((key) => key === normalized.split('-')[0]) ??
      (normalized.split('-')[0] === 'zh' ? 'zh-cn' : undefined)
    if (match && catalogs[match]) {
      language = match
      return
    }
  }
}

export function uiLanguage(): string {
  return language
}
export function t(key: MessageKey, ...values: (string | number)[]): string {
  return (catalogs[language]?.[key]?.message || english[key].message).replace(
    /\$(\d+)/g,
    (_, index: string) => String(values[Number(index) - 1] ?? ''),
  )
}
