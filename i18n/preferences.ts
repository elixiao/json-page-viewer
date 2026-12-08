import { getPlatform } from '../platform'
import { selectLanguage } from './index'
export async function loadLanguagePreference(): Promise<void> {
  let saved: unknown
  try {
    saved = await getPlatform().readSetting('language')
  } catch {
    /* Use automatic language when storage is unavailable. */
  }
  selectLanguage(
    typeof saved === 'string' ? saved : 'auto',
    getPlatform().languages(),
  )
}
let pending = Promise.resolve()
export function changeLanguage(value: string): void {
  selectLanguage(value, getPlatform().languages())
  pending = pending
    .then(() => getPlatform().writeSetting('language', value))
    .catch(() => {
      /* Selection still works for the current page. */
    })
}
