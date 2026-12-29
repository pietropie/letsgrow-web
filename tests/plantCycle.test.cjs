const { test } = require('node:test')
const assert = require('node:assert/strict')
const { phaseCardView, DOTS } = require('../src/lib/plant-cycle.ts')
const view = (cycle, x = {}) => phaseCardView({ phase: 'unknown', phaseDays: null, flowerDays: null, cycle, ...x })

test('no phase registered: the cycle day of the estimate, and the likely phase apart', () => {
  assert.deepEqual(view({ cycle_day: 2, cycle_total_days: 90, cycle_past_estimate: false, phase_estimate: 'germination' }),
    { title: null, time: 2, days: '2 de 90 · estimativa', dots: 1, likelyPhase: 'germination' })
  assert.equal(view({ cycle_day: 45, cycle_total_days: 90 }).dots, DOTS / 2)
})

test('past the estimate: full dots and never "91 de 90"', () => {
  const v = view({ cycle_day: 91, cycle_total_days: null, cycle_past_estimate: true, phase_estimate: null })
  assert.equal(v.days, '91 dias · passou da estimativa')
  assert.equal(v.dots, DOTS)
})

test('cycle day without a total: no estimate', () => {
  assert.deepEqual(view({ cycle_day: 12, cycle_total_days: null, cycle_past_estimate: false, phase_estimate: 'seedling' }),
    { title: null, time: 12, days: 'sem estimativa', dots: 0, likelyPhase: 'seedling' })
})

test('registered phase: title and TEMPO keep the phase day, DIAS the cycle', () => {
  const cycle = { cycle_day: 60, cycle_total_days: 101, cycle_past_estimate: false, phase_estimate: null }
  const v = view(cycle, { phase: 'flower', phaseDays: 22, flowerDays: 63 })
  assert.equal(v.title, 'Dia 22')
  assert.equal(v.time, 22)
  assert.equal(v.days, '60 de 101 · estimativa')
  // Fase registrada sem a data de início: não troca o dia da fase pelo do ciclo, nem mostra fase provável.
  const noStart = view({ ...cycle, phase_estimate: 'veg' }, { phase: 'veg' })
  assert.equal(noStart.time, null)
  assert.equal(noStart.likelyPhase, null)
})

test('without the new fields the card stays as before', () => {
  for (const cycle of [undefined, null, {}, { cycle_day: null, cycle_total_days: null, cycle_past_estimate: false, phase_estimate: null }]) {
    assert.deepEqual(view(cycle), { title: null, time: null, days: 'sem estimativa', dots: 0, likelyPhase: null })
    assert.deepEqual(view(cycle, { phase: 'veg', phaseDays: 5 }), { title: 'Dia 5', time: 5, days: 'sem estimativa', dots: 0, likelyPhase: null })
    assert.deepEqual(view(cycle, { phase: 'flower', phaseDays: 21, flowerDays: 63 }), { title: 'Dia 21 de 63', time: 21, days: '21 de 63', dots: 9, likelyPhase: null })
  }
})
