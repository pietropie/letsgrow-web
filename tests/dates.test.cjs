// Copiado de letsgrow-mobile/tests/dates.test.cjs por scripts/sync-shared.mjs.
// Dates without time (germination, flip, harvest) are local days: in Brasília they must not go back one day.
process.env.TZ = 'America/Sao_Paulo'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { dayMonthSlash, dayMonthTime, daysSinceDate, fullDateTime, shortDayMonth, todayLocalDate } = require('../src/shared/lib/dates.ts')

test('a date without time keeps its own day in Brasília', () => {
  assert.equal(new Date('2026-12-28').getDate(), 27) // the trap: read as UTC
  assert.equal(dayMonthSlash('2026-12-28'), '28/12')
  assert.equal(shortDayMonth('2026-12-28'), '28 dez')
  assert.equal(dayMonthSlash('2027-01-01'), '01/01')
  assert.equal(dayMonthTime('2026-12-28'), '28 dez · 00:00')
  assert.equal(fullDateTime('2026-12-28'), '28 dez 2026 · 00:00')
  assert.equal(daysSinceDate(todayLocalDate()), 0)
})

test('a date with time still shows the local day and hour', () => {
  assert.equal(dayMonthSlash('2026-12-28T01:30:00Z'), '27/12')
  assert.equal(shortDayMonth('2026-12-28T01:30:00Z'), '27 dez')
  assert.equal(dayMonthTime('2026-12-28T15:00:00Z'), '28 dez · 12:00')
})

test('missing or invalid dates stay empty', () => {
  for (const v of [null, undefined, '', 'abc']) assert.equal(dayMonthSlash(v), null)
})

test('a record near midnight counts on its day in Brasília, not on the UTC day', () => {
  const at = (day, time) => new Date(`${day}T${time}:00-03:00`).toISOString() // as the API sends it, in UTC
  const morning = new Date('2026-12-29T10:00:00-03:00')
  for (const time of ['20:59', '21:00', '23:59']) {
    assert.equal(daysSinceDate(at('2026-12-28', time), morning), 1, `yesterday ${time}`) // ONTEM, day 2
    assert.equal(daysSinceDate(at('2026-12-28', time), new Date('2026-12-28T23:59:30-03:00')), 0, `same night ${time}`) // HOJE, day 1
  }
  assert.equal(daysSinceDate(at('2026-12-29', '00:00'), morning), 0)
  assert.equal(daysSinceDate(at('2026-12-28', '23:59'), new Date('2026-12-29T00:00:00-03:00')), 1)
  // A phase that starts with a FASE record at 22h: 8 days later, not 7.
  assert.equal(daysSinceDate(at('2026-12-21', '22:00'), morning), 8)
})

test('the count is the same with and without time, at any hour', () => {
  for (const h of ['00:00', '20:59', '21:00', '23:59']) {
    const now = new Date(`2026-12-29T${h}:00-03:00`)
    assert.equal(daysSinceDate('2026-12-28', now), 1)
    assert.equal(daysSinceDate('2026-12-28T15:00:00Z', now), 1)
    assert.equal(daysSinceDate('2026-12-30', now), 0)
  }
})
