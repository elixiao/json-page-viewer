import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  automaticTimestampUnit,
  inferTimestampUnit,
  timestampDate,
  formatTimestamp,
} from '../core/timestamp'

await test('recognizes time names and seconds/milliseconds conservatively', () => {
  for (const key of [
    'createdAt',
    'updated_at',
    'timestamp',
    'eventTime',
    'create_time',
    'timestamp_ms',
  ]) {
    assert.equal(
      automaticTimestampUnit('1560096000000', JSON.stringify(key)),
      'milliseconds',
    )
    assert.equal(
      automaticTimestampUnit('1560096000', JSON.stringify(key)),
      'seconds',
    )
  }
  for (const key of [
    'id',
    'orderId',
    'time_id',
    'duration',
    'timeout',
    'time_count',
    'value',
  ]) {
    assert.equal(
      automaticTimestampUnit('1560096000000', JSON.stringify(key)),
      null,
    )
  }
  assert.equal(automaticTimestampUnit('1560096000000'), null)
  assert.equal(automaticTimestampUnit('0', '"createdAt"'), null)
})
await test('renders explicit timezone offsets and millisecond precision', () => {
  const date = timestampDate('1560096000123', 'milliseconds')
  assert.ok(date)
  assert.equal(
    formatTimestamp(date, 'Asia/Shanghai'),
    '2019-06-10 00:00:00.123 (UTC+08:00)',
  )
  assert.equal(formatTimestamp(date, 'UTC'), '2019-06-09 16:00:00.123 (UTC)')
  assert.match(
    formatTimestamp(date, 'America/New_York'),
    /12:00:00.123 \(UTC-04:00\)/,
  )
  assert.equal(
    timestampDate('1560096000', 'seconds')?.toISOString(),
    '2019-06-09T16:00:00.000Z',
  )
})
await test('manual conversion allows epoch and negative dates, refuses rounding or overflow', () => {
  assert.equal(
    timestampDate('0', 'seconds')?.toISOString(),
    '1970-01-01T00:00:00.000Z',
  )
  assert.equal(
    timestampDate('-1', 'milliseconds')?.toISOString(),
    '1969-12-31T23:59:59.999Z',
  )
  for (const value of [
    '12345678901234567890',
    '1.5',
    '1e3',
    'NaN',
    '8640000000000001',
  ]) {
    assert.equal(timestampDate(value, 'milliseconds'), null)
  }
  assert.equal(inferTimestampUnit('42'), null)
  assert.equal(inferTimestampUnit('4102444800000'), null)
})
