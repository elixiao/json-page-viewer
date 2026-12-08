export interface Platform {
  languages(): readonly string[]
  readSetting(key: string): Promise<unknown>
  writeSetting(key: string, value: number | string): Promise<void>
}
let current: Platform | undefined
export function configurePlatform(platform: Platform): void {
  current = platform
}
export function getPlatform(): Platform {
  if (!current)
    throw new Error(
      'Platform must be configured by the application entry point',
    )
  return current
}
