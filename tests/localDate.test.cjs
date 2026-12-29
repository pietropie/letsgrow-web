// Fuso de Brasília em qualquer máquina: o CI roda em UTC, onde o erro não aparece. Vem antes de qualquer data.
process.env.TZ = 'America/Sao_Paulo'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { ddmm, localDay } = require('../src/lib/local-date.ts')
const { shortDayMonth } = require('../src/shared/lib/dates.ts')

test('the test really runs in Brasília time', () => {
  assert.equal(new Date('2026-12-28').getDate(), 27)
})

test('a date without time keeps its own day (GERMINOU)', () => {
  assert.equal(ddmm('2026-12-28'), '28/12')
  assert.equal(ddmm('2026-03-01'), '01/03')
  assert.equal(ddmm('2027-01-01'), '01/01')
})

test('the harvest date of an archived plant keeps its own day (COLHIDA)', () => {
  assert.equal(shortDayMonth(localDay('2026-12-28')), '28 dez')
  assert.equal(shortDayMonth(localDay('2027-01-01')), '1 jan')
})

test('a date with time still shows the local day', () => {
  assert.equal(ddmm('2026-12-28T01:30:00Z'), '27/12')
  assert.equal(ddmm('2026-12-28T12:00:00Z'), '28/12')
  assert.equal(localDay('2026-12-28T01:30:00Z'), '2026-12-28T01:30:00Z')
})

test('missing or invalid dates give null', () => {
  for (const v of [null, undefined, '', 'sem data', '2026-13-40']) assert.equal(ddmm(v), null)
})
