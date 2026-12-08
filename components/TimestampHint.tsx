import { useTranslation } from '../i18n/react'
import { useId, useState } from 'react'
import {
  automaticTimestampUnit,
  formatTimestamp,
  inferTimestampUnit,
  timestampDate,
  type TimestampUnit,
} from '../core/timestamp'

const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone

interface Props {
  raw: string
  property?: string
  comma: string
}

export function TimestampHint({ raw, property, comma }: Props) {
  const t = useTranslation()
  const automatic = automaticTimestampUnit(raw, property)
  const [opened, setOpened] = useState(false)
  const [inspected, setInspected] = useState(false)
  const [unit, setUnit] = useState<TimestampUnit>(
    () => automatic ?? inferTimestampUnit(raw) ?? 'milliseconds',
  )
  const [zone, setZone] = useState('local')
  const id = useId()
  const date = inspected || automatic ? timestampDate(raw, unit) : null
  const label = date
    ? formatTimestamp(date, zone === 'local' ? localZone : 'UTC')
    : t('invalidTimestamp')
  return (
    <>
      <button
        type="button"
        className="timestamp-number number"
        aria-label={t('inspectTimestamp', raw)}
        aria-expanded={opened}
        aria-controls={id}
        onClick={() => {
          setInspected(true)
          setOpened((value) => !value)
        }}
      >
        {raw}
      </button>
      {comma}
      {(automatic || inspected) && date && (
        <span className="timestamp-hint"> → {label}</span>
      )}
      {opened && (
        <span
          id={id}
          className="timestamp-panel"
          role="group"
          aria-label={t('timestampDetails')}
        >
          <span className="timestamp-result">{label}</span>
          <label>
            {t('unit')}{' '}
            <select
              aria-label={t('timestampUnit')}
              value={unit}
              onChange={(event) => setUnit(event.target.value as TimestampUnit)}
            >
              <option value="seconds">{t('seconds')}</option>
              <option value="milliseconds">{t('milliseconds')}</option>
            </select>
          </label>
          <label>
            {t('timeZone')}{' '}
            <select
              aria-label={t('timestampZone')}
              value={zone}
              onChange={(event) => setZone(event.target.value)}
            >
              <option value="local">{t('localZone', localZone)}</option>
              <option value="UTC">UTC</option>
            </select>
          </label>
          <button type="button" onClick={() => setOpened(false)}>
            {t('hideTimestamp')}
          </button>
        </span>
      )}
    </>
  )
}
