import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { languagePreference, subscribeLanguage, t, uiLanguage } from './index'
const LanguageContext = createContext('auto:en')
export function LanguageProvider({
  children,
  host,
  updateTitle = false,
}: {
  children: ReactNode
  host: HTMLElement
  updateTitle?: boolean
}) {
  const snapshot = useSyncExternalStore(
    subscribeLanguage,
    () => `${languagePreference()}:${uiLanguage()}`,
  )
  useEffect(() => {
    host.lang = uiLanguage()
    if (updateTitle) {
      document.documentElement.lang = uiLanguage()
      document.title = t('viewerTitle')
    }
  }, [snapshot, host, updateTitle])
  return (
    <LanguageContext.Provider value={snapshot}>
      {children}
    </LanguageContext.Provider>
  )
}
export function useTranslation(): typeof t {
  useContext(LanguageContext)
  return t
}
