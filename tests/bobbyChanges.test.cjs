// Copiado de letsgrow-mobile/tests/bobbyChanges.test.cjs por scripts/sync-shared.mjs.
// UX item 35: the phase to confirm, the estimates Bobby changed and plants in different phases.
process.env.TZ = 'America/Sao_Paulo'
require('node:module').registerHooks({ resolve: (spec, ctx, next) => { try { return next(spec, ctx) } catch (e) { if (spec.startsWith('.')) return next(spec + '.ts', ctx); throw e } } })
const { test } = require('node:test')
const assert = require('node:assert/strict')
const b = require('../src/shared/lib/bobbyChanges.ts')

const now = new Date('2026-12-29T15:00:00-03:00')
const proposal = (extra = {}) => ({ id: 'x', from_phase: 'veg', to_phase: 'flower', title: 'Parece que entrou em floração. Confirmar?', reason: 'A luz está em 12 horas.', suggested_date: '2026-12-29', min_date: '2026-11-08', style: 'statement', ...extra })
const change = (extra = {}) => ({ id: 'c', field: 'cycle_total_days', old_value: 90, new_value: 97, old_label: '90 dias', new_label: '97 dias', origin: 'bobby', rule: 'trichomes_clear', reason: 'Tricomas 70% transparentes.', created_at: '2026-12-29T10:12:00-03:00', undone_at: null, can_undo: true, ...extra })

test('proposal: date label, default date and the registered phase', () => {
  const v = b.proposalView(proposal(), { strain_type: 'photo' }, 'indoor', '2026-12-08')
  assert.equal(v.dateLabel, 'Data da mudança'); assert.equal(v.date, '29/12/2026')
  assert.equal(v.registered, 'Fase registrada hoje: Vegetativa, desde 08/12.')
  assert.equal(b.proposalView(proposal(), { strain_type: 'auto' }, 'indoor', null).dateLabel, 'Início da floração')
  assert.equal(b.proposalView(proposal(), { strain_type: 'photo' }, 'outdoor', null).dateLabel, 'Início da floração')
  assert.equal(b.proposalView(proposal({ style: 'question' }), { strain_type: 'photo' }, undefined, null).dateLabel, 'Início da floração')
  assert.equal(b.proposalView(proposal({ to_phase: 'veg' }), { strain_type: 'auto' }, 'outdoor', null).dateLabel, 'Data da mudança')
  assert.equal(b.proposalView(proposal({ from_phase: 'unknown' }), { strain_type: 'photo' }, 'indoor', '2026-12-08').registered, 'Fase registrada hoje: nenhuma.')
})

test('proposal date: from germination to today, and the suggested one always', () => {
  const p = proposal({ suggested_date: '2020-03-10', min_date: '2020-01-10' })
  assert.deepEqual(b.proposalDate('10/01/2020', p), { date: '2020-01-10' })
  assert.match(b.proposalDate('09/01/2020', p).error, /entre 10\/01\/2020 e hoje/)
  for (const bad of ['', '31/02/2020', 'ontem', '01/01/2999']) assert.ok(b.proposalDate(bad, p).error)
  assert.deepEqual(b.proposalDate('05/05/2019', { ...p, min_date: null }), { date: '2019-05-05' })
  assert.match(b.proposalDate('01/01/2999', { ...p, min_date: null }).error, /até hoje/)
  assert.deepEqual(b.proposalDate('01/01/2999', { ...p, suggested_date: '2999-01-01' }), { date: '2999-01-01' })
})

test('changes: undo only when allowed, the person\'s own data and the undone ones', () => {
  const v = b.changeView(change())
  assert.equal(v.title, 'Estimativa: 90 → 97 dias'); assert.equal(v.when, '29 dez · 10:12'); assert.equal(v.canUndo, true); assert.equal(v.tag, null)
  const mine = b.changeView(change({ origin: 'person', rule: 'strain_cycle', can_undo: false }))
  assert.equal(mine.tag, 'Informado por você'); assert.equal(mine.canUndo, false)
  // An older Bobby change can no longer be undone, but it was not the person's.
  assert.equal(b.changeView(change({ rule: 'flip_plus_default', can_undo: false })).tag, null)
  const undone = b.changeView(change({ undone_at: '2026-12-29T22:30:00-03:00', can_undo: false }))
  assert.equal(undone.tag, 'Desfeita em 29/12'); assert.equal(undone.canUndo, false)
  assert.equal(b.changeView(change({ old_value: null, old_label: 'Sem estimativa' })).title, 'Estimativa: sem estimativa → 97 dias')
})

test('FASE block: adjusted, undone today, and nothing for the rest', () => {
  assert.deepEqual([b.changeBlock(change(), now).kicker, b.changeBlock(change(), now).undoId], ['Ajuste do Bobby · hoje', 'c'])
  assert.equal(b.changeBlock(change({ created_at: '2026-12-20T10:00:00-03:00' }), now).kicker, 'Ajuste do Bobby · 20 dez')
  assert.equal(b.changeBlock(change({ can_undo: false }), now).undoId, null)
  const undone = change({ can_undo: false, undone_at: '2026-12-29T14:00:00-03:00' })
  assert.equal(b.changeBlock(undone, now).title, 'A estimativa voltou para 90 dias.')
  assert.equal(b.changeBlock(undone, new Date('2026-12-30T09:00:00-03:00')), null)
  for (const c of [null, undefined, change({ origin: 'person', can_undo: false }), change({ field: 'target_phase' })]) assert.equal(b.changeBlock(c, now), null)
})

test('409 and 404 are stale; other errors are not', () => {
  assert.deepEqual([409, 404, 422, 500].map(status => b.isStale({ response: { status } })), [true, true, false, false])
  assert.equal(b.isStale(new Error('network')), false)
})

const mix = (phase, count, names, estimated = 0) => ({ phase, count, estimated, plants: names.map((name, i) => ({ id: name + i, name })) })
const ranges = [{ metric: 'temp_air', source: 'phase' }, { metric: 'humidity_air', source: 'custom' }]
test('plants in different phases: majority, the ones left out, and the age only as a guess', () => {
  const r = { grow_id: 'g', phase: 'flower', ranges, phase_mix: [mix('flower', 2, ['B2', 'B3']), mix('seedling', 1, ['Aurora'])] }
  assert.equal(b.phaseMixLine(r), 'Metas para floração (2 de 3 plantas). A Aurora está em muda.')
  assert.equal(b.phaseMixLine({ ...r, phase_mix: [r.phase_mix[0], mix('seedling', 1, ['Aurora'], 1)] }), 'Metas para floração (2 de 3 plantas). A Aurora parece estar em muda.')
  assert.equal(b.phaseMixLine({ ...r, phase: 'veg', phase_mix: [mix('veg', 2, ['a', 'b'], 2), mix('seedling', 2, ['C', 'D'])] }), 'Metas para vegetativo (2 de 4 plantas, pela idade). A C e a D estão em muda.')
  assert.equal(b.phaseMixLine({ ...r, phase_mix: [r.phase_mix[0]] }), null)
  assert.equal(b.phaseMixLine({ ...r, ranges: [{ metric: 'temp_air', source: 'custom' }] }), null)
  assert.equal(b.phaseMixLine({ grow_id: 'g', phase: 'veg', ranges }), null)
  assert.equal(b.phaseMixLine(undefined), null)
})

test('a flip record: "Flip" for photoperiod indoors, "Início da floração" for an autoflower or outdoors', () => {
  const { eventLabel } = require('../src/shared/lib/plantFacts.ts')
  const { entryTitle } = require('../src/shared/lib/diaryEntries.ts')
  const flip = { event_type: 'flip' }
  assert.equal(eventLabel(flip, 'photo', 'indoor'), 'Flip')
  assert.equal(eventLabel(flip, 'auto', 'indoor'), 'Início da floração')
  assert.equal(eventLabel(flip, 'photo', 'outdoor'), 'Início da floração')
  assert.equal(eventLabel(flip, 'photo', 'greenhouse'), 'Início da floração')
  // One fact is enough when it settles the name; without it, the name stays.
  assert.equal(eventLabel(flip, 'auto'), 'Início da floração')
  assert.equal(eventLabel(flip, undefined, 'outdoor'), 'Início da floração')
  for (const facts of [[], [null, null], ['photo'], ['unknown', 'indoor']]) assert.equal(eventLabel(flip, ...facts), 'Flip')
  assert.equal(eventLabel({ event_type: 'watering' }, 'auto', 'outdoor'), 'Rega')
  assert.equal(eventLabel({ event_type: 'novo' }), null)
  assert.equal(entryTitle(flip), 'FLIP')
  assert.equal(entryTitle(flip, { strainType: 'auto', growType: 'indoor' }), 'INÍCIO DA FLORAÇÃO')
  assert.equal(entryTitle({ event_type: 'novo' }), 'REGISTRO')
})
