// Só da web: pedido de fase, ajuste da estimativa e plantas em fases diferentes (UX item 35, parte 2).
process.env.TZ = 'America/Sao_Paulo'
require('node:module').registerHooks({ resolve: (spec, ctx, next) => { try { return next(spec, ctx) } catch (e) { if (spec.startsWith('.')) return next(spec + '.ts', ctx); throw e } } })
const { test } = require('node:test')
const assert = require('node:assert/strict')
const b = require('../src/lib/bobby-updates.ts')
const today = '2026-12-29'
const proposal = { id: 'p', from_phase: 'veg', to_phase: 'flower', title: 't', reason: 'r', suggested_date: today, min_date: '2026-11-24', style: 'statement' }
const change = { id: 'c', field: 'cycle_total_days', old_value: 90, new_value: 97, old_label: '90 dias', new_label: '97 dias', origin: 'bobby', reason: 'r', created_at: today, undone_at: null, can_undo: true }

test('the date field: suggested date, between germination and today', () => {
  assert.deepEqual(b.proposalForm(proposal, { strain_type: 'photo' }, 'indoor', today), { label: 'Data da mudança', initial: today, min: '2026-11-24', max: today })
  assert.equal(b.proposalForm({ ...proposal, suggested_date: '2026-12-30' }, {}, 'indoor', today).initial, today)
  assert.equal(b.proposalForm({ ...proposal, suggested_date: '2026-12-10', min_date: null }, {}, 'indoor', today).min, undefined)
  assert.equal(b.isoDay(new Date('2026-12-30T01:00:00Z')), today)
})

test('"Início da floração" for automatics and outdoors, only for flowering', () => {
  const label = (p, plant, grow) => b.proposalForm({ ...proposal, ...p }, plant, grow, today).label
  assert.equal(label({}, { strain_type: 'auto' }, 'indoor'), 'Início da floração')
  assert.equal(label({ style: 'question' }, { strain_type: 'photo' }, undefined), 'Início da floração')
  assert.equal(label({}, { strain_type: 'photo' }, 'greenhouse'), 'Início da floração')
  assert.equal(label({ to_phase: 'veg' }, { strain_type: 'auto' }, 'outdoor'), 'Data da mudança')
})

test('dates out of range are refused before sending', () => {
  assert.equal(b.proposalDateError(today, '2026-11-24', today), null)
  assert.equal(b.proposalDateError('2026-11-24', '2026-11-24', today), null)
  assert.match(b.proposalDateError('2026-11-23', '2026-11-24', today), /germinação/)
  assert.equal(b.proposalDateError('2026-12-30', undefined, today), 'Escolha uma data até hoje.')
  assert.equal(b.proposalDateError('', undefined, today), 'Informe a data.')
})

test('home: one line per plant, after the environment and watering, before Bobby', () => {
  const items = ['AMBIENTE', 'REGA', 'BOBBY'].map(tag => ({ key: tag, tag, title: tag, meta: '' }))
  const r = b.withPhaseLines(items, 5, [{ id: '1', name: 'Aurora', proposal }, { id: '2', name: 'Sol', proposal: null }, { id: '3', name: 'Lua', proposal: undefined }])
  assert.deepEqual(r.items.map(i => i.tag), ['AMBIENTE', 'REGA', 'FASE', 'BOBBY'])
  assert.equal(r.total, 6)
  assert.equal(r.items[2].title, 'Aurora entrou em floração?')
  assert.deepEqual(b.withPhaseLines([], 0, [{ id: '1', name: 'A', proposal: undefined }]), { items: [], total: 0 })
})

test('home: many plants keep three lines and the whole count; harvest is never asked', () => {
  const plants = [1, 2, 3, 4, 5].map(n => ({ id: `${n}`, name: `P${n}`, proposal }))
  const r = b.withPhaseLines([], 0, plants)
  assert.equal(r.items.length, 3); assert.equal(r.total, 5)
  assert.equal(b.withPhaseLines([], 0, [{ id: '1', name: 'A', proposal: { ...proposal, to_phase: 'harvest' } }]).total, 0)
})

test('the adjustment in words, with and without a previous estimate', () => {
  assert.equal(b.changeTitle(change), 'Estimativa: 90 → 97 dias')
  const none = { ...change, old_value: null, old_label: 'Sem estimativa' }
  assert.equal(b.changeTitle(none), 'Estimativa: Sem estimativa → 97 dias')
  assert.equal(b.undoneText(change), 'A estimativa voltou para 90 dias.')
  assert.equal(b.undoneText(none), 'A planta voltou a ficar sem estimativa.')
})

test('the harvest estimate disappears once past', () => {
  assert.equal(b.harvestEstimate(today, today), today)
  for (const d of ['2026-12-28', null, undefined]) assert.equal(b.harvestEstimate(d, today), null)
})
