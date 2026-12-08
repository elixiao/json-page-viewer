export type TimestampUnit = 'seconds' | 'milliseconds'

// Deliberately bounded: older/far-future dates remain available through manual inspection.
const AUTO_MIN = Date.UTC(2000, 0, 1)
const AUTO_MAX = Date.UTC(2100, 0, 1)

export function inferTimestampUnit(raw: string): TimestampUnit | null {
  for (const unit of ['seconds', 'milliseconds'] as const) {
    const date = timestampDate(raw, unit)
    if (date && date.getTime() >= AUTO_MIN && date.getTime() < AUTO_MAX)
      return unit
  }
  return null
}

export function automaticTimestampUnit(
  raw: string,
  property?: string,
): TimestampUnit | null {
  if (property === undefined) return null
  const name: unknown = JSON.parse(property)
  if (typeof name !== 'string') return null
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
  if (
    words.some((word) =>
      ['id', 'count', 'duration', 'timeout', 'ttl', 'elapsed'].includes(word),
    )
  )
    return null
  const normalized = words.join('_')
  const temporal =
    /(?:^|_)(?:timestamp|time|date)(?:_(?:ms|s|seconds|milliseconds))?$/.test(
      normalized,
    ) ||
    /(?:^|_)(?:created|updated|deleted|modified|published|started|finished|expires|expired|sent|received)_at$/.test(
      normalized,
    )
  return temporal ? inferTimestampUnit(raw) : null
}

/** Convert only exact integer tokens: never round large IDs or fractional values. */
export function timestampDate(raw: string, unit: TimestampUnit): Date | null {
  if (!/^-?(?:0|[1-9]\d*)$/.test(raw)) return null
  const number = Number(raw)
  if (!Number.isSafeInteger(number)) return null
  const milliseconds = unit === 'seconds' ? number * 1000 : number
  if (!Number.isSafeInteger(milliseconds)) return null
  const date = new Date(milliseconds)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatTimestamp(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
    hourCycle: 'h23',
    timeZoneName: 'longOffset',
  }).formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}:${part('second')}.${part('fractionalSecond')} (${part('timeZoneName').replace('GMT', 'UTC')})`
}
