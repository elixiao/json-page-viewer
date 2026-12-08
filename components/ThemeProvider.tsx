import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react'
import { saveTheme, type Theme } from '../core/settings'

const ThemeContext = createContext<{
  theme: Theme
  changeTheme: (theme: Theme) => void
}>({ theme: 'system', changeTheme: () => {} })

export function ThemeProvider({
  children,
  host,
  initialTheme,
}: {
  children: ReactNode
  host: HTMLElement
  initialTheme: Theme
}) {
  const [theme, setTheme] = useState(initialTheme)

  useLayoutEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    const { style } = document.documentElement
    const property = 'color-scheme'
    const original = style.getPropertyValue(property)
    const priority = style.getPropertyPriority(property)

    function applyTheme() {
      const systemTheme = system.matches ? 'dark' : 'light'
      const resolved = theme === 'system' ? systemTheme : theme
      host.dataset.theme = resolved
      style.setProperty(property, resolved)
    }

    applyTheme()
    if (theme === 'system') system.addEventListener('change', applyTheme)
    return () => {
      system.removeEventListener('change', applyTheme)
      style.setProperty(property, original, priority)
    }
  }, [host, theme])

  function changeTheme(value: Theme) {
    setTheme(value)
    // Keep the selected theme for this page when storage is unavailable.
    void saveTheme(value).catch(() => {})
  }

  return (
    <ThemeContext.Provider value={{ theme, changeTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
