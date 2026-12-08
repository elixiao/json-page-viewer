export const DEFAULT_EXPAND_DEPTH = 3
export const EXPAND_DEPTHS = [1, 2, 3, 4, 5] as const
export const PAGE_SIZE = 200
export const ROOT_PATH = 'root'

export function normalizeExpandDepth(value: unknown): number {
  return typeof value === 'number' &&
    EXPAND_DEPTHS.some((depth) => depth === value)
    ? value
    : DEFAULT_EXPAND_DEPTH
}

/** The root container counts as level 1. Overrides preserve individual toggles. */
export function isPathExpanded(
  path: string,
  depth: number,
  overrides: ReadonlyMap<string, boolean>,
): boolean {
  return overrides.get(path) ?? path.split('/').length <= depth
}
