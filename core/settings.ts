import { getPlatform } from '../platform'
import { DEFAULT_EXPAND_DEPTH, normalizeExpandDepth } from './tree'

const DEPTH_KEY = 'defaultExpandDepth'
const THEME_KEY = 'theme'

export type Theme = 'system' | 'light' | 'dark'

export async function loadExpandDepth(): Promise<number> {
  try {
    return normalizeExpandDepth(await getPlatform().readSetting(DEPTH_KEY))
  } catch {
    return DEFAULT_EXPAND_DEPTH
  }
}

export async function saveExpandDepth(depth: number): Promise<void> {
  await getPlatform().writeSetting(DEPTH_KEY, normalizeExpandDepth(depth))
}

export async function loadTheme(): Promise<Theme> {
  try {
    const theme = await getPlatform().readSetting(THEME_KEY)
    return theme === 'light' || theme === 'dark' ? theme : 'system'
  } catch {
    return 'system'
  }
}

export async function saveTheme(theme: Theme): Promise<void> {
  await getPlatform().writeSetting(THEME_KEY, theme)
}
