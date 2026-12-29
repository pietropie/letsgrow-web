// Copiado de letsgrow-mobile/tests/envCard.test.cjs por scripts/sync-shared.mjs.
// Environment card in the panel (UX items 22 and 23b): origin markers, out-of-range markers, light split, counts.
process.env.TZ = 'America/Sao_Paulo'
require('node:module').registerHooks({ resolve: (spec, ctx, next) => { try { return next(spec, ctx) } catch (e) { if (spec.startsWith('.')) return next(spec + '.ts', ctx); throw e } } })
const { test } = require('node:test')
const assert = require('node:assert/strict')
const e = require('../src/shared/lib/envCard.ts')

const now = new Date('2026-11-11T15:00:00-03:00')
const ago = min => new Date(now.getTime() - min * 60000).toISOString()
const none = { value: null }
const grow = { name: 'Tenda TESTE', grow_type: 'indoor', tent_width_cm: 80, tent_depth_cm: 80, tent_height_cm: 160, pot_count: 2 }
const base = { grow, temperature: none, humidity: none, vpd: none, schedule: { onAt: null, light: null }, minute: 900, plants: 0, attention: [], now }

test('a live sensor reading is the only green marker; an old one turns grey', () => {
  assert.deepEqual(e.readingMarker({ value: 24, source: 'sensor', observed_at: ago(4) }, null, 2, now), { label: 'SENSOR · HÁ 4 MIN', tone: 'green' })
  assert.equal(e.readingMarker({ value: 24, source: 'sensor', observed_at: ago(60 * 24 * 3) }, null, 2, now).tone, 'grey')
})

test('manual and missing readings are grey; out of the target is pink and replaces the origin', () => {
  const m = e.readingMarker({ value: 24, source: 'manual', observed_at: ago(30) }, 25, 2, now)
  assert.equal(m.tone, 'grey'); assert.match(m.label, /^MANUAL/)
  assert.deepEqual(e.readingMarker(none, 25, 2, now), { label: 'SEM LEITURA', tone: 'grey' })
  assert.deepEqual(e.readingMarker({ value: 29, source: 'sensor', observed_at: ago(2) }, 25, 2, now), { label: 'ACIMA DA FAIXA', tone: 'pink' })
  assert.deepEqual(e.readingMarker({ value: 40, source: 'manual', observed_at: ago(2) }, 55, 3, now), { label: 'ABAIXO DA FAIXA', tone: 'pink' })
})

test('no readings, no schedule: grey lamp, dashes, no light bar, type and size marker', () => {
  const v = e.envCardView(base)
  assert.equal(v.lamp, 'none'); assert.equal(v.light, null); assert.equal(v.sentence, null)
  assert.equal(v.typeMarker, 'INDOOR · 80×80×160'); assert.equal(v.counts, '0 PLANTAS · 2 VASOS'); assert.equal(v.vpd.marker, 'SEM LEITURA')
})

test('readings and a schedule: green lamp, the light split and what is left', () => {
  const v = e.envCardView({ ...base, temperature: { value: 24, source: 'manual', observed_at: ago(10) }, vpd: { value: 1.1, source: null },
    schedule: { onAt: 6 * 60, light: 18 * 60 }, minute: 15 * 60, plants: 1 })
  assert.equal(v.lamp, 'ok'); assert.equal(v.vpd.marker, 'CALCULADO'); assert.equal(v.counts, '1 PLANTA · 2 VASOS')
  assert.equal(v.light.onShare, 0.75); assert.match(v.light.marker, /^LUZ ACESA · FALTAM /)
  const off = e.envCardView({ ...base, schedule: { onAt: 6 * 60, light: 12 * 60 }, minute: 20 * 60 })
  assert.equal(off.light.marker, 'LUZ APAGADA · LIGA ÀS 06:00')
})

test('attention items: red lamp and the first one as the sentence; outdoors has no light bar; no size without all three', () => {
  const v = e.envCardView({ ...base, grow: { ...grow, grow_type: 'outdoor', tent_height_cm: null, pot_count: null }, schedule: { onAt: 360, light: 720 },
    attention: [{ title: 'Umidade da Tenda TESTE acima da faixa', meta: '68 % · faixa 55 %', tag: 'CLIMA', target: { kind: 'grow', id: 'g' } }] })
  assert.equal(v.lamp, 'alert'); assert.equal(v.light, null); assert.equal(v.typeMarker, 'EXTERNO'); assert.equal(v.counts, '0 PLANTAS')
  assert.equal(e.envCardView({ ...base, plants: 1, grow: { ...grow, pot_count: 0 } }).counts, '1 PLANTA')
  assert.equal(v.sentence, 'Umidade da Tenda TESTE acima da faixa: 68 % · faixa 55 %.')
})

// ── Item 36: the weather outside stands in for a missing temperature, only on the display ──
const place = { lat: -22.9, lon: -47.06 }
const weather = { temperature: 31.4, fetched_at: ago(30) }

test('item 36: without a reading, the weather outside in grey, with its time, also for the screen reader', () => {
  const v = e.temperatureView(none, 24, place, weather, now)
  assert.equal(v.value, 31); assert.equal(v.outside, true)
  assert.deepEqual(v.marker, { label: 'LÁ FORA · 14:30', tone: 'grey' })
  assert.match(v.spoken, /Clima do local, lá fora: 31 graus, 14:30/)
})

test('item 36: a reading always wins and the weather is not asked for', () => {
  const manual = { value: 25, source: 'manual', observed_at: ago(60 * 24 * 5) }
  const v = e.temperatureView(manual, 24, place, weather, now)
  assert.equal(v.value, 25); assert.match(v.marker.label, /^MANUAL · 6 nov/); assert.equal(v.outside, false)
  assert.equal(e.needsOutside(manual, place), false)
  assert.equal(e.needsOutside({ value: 0 }, place), false)
  assert.equal(e.needsOutside(none, place), true)
  assert.equal(e.needsOutside(none, { lat: null, lon: null }), false)
  assert.equal(e.needsOutside(none, {}), false)
})

test('item 36: no weather, old weather or no place stay "SEM LEITURA"; only a missing place offers to set it', () => {
  for (const w of [null, undefined, { temperature: 31, fetched_at: null }, { temperature: 31, fetched_at: ago(61) }]) {
    const v = e.temperatureView(none, 24, place, w, now)
    assert.equal(v.value, null); assert.equal(v.marker.label, 'SEM LEITURA'); assert.equal(v.noPlace, false)
  }
  assert.equal(e.temperatureView(none, 24, { lat: null, lon: null }, weather, now).noPlace, true)
  assert.equal(e.temperatureView(none, 24, { lat: null, lon: null }, weather, now).value, null)
  assert.equal(e.temperatureView(none, 24, {}, null, now).noPlace, false)
})

test('item 36: the weather outside does not light the lamp, fill the VPD or the humidity', () => {
  const v = e.envCardView({ ...base, targetTemp: 24, place, weather })
  assert.equal(v.temperature.value, 31); assert.equal(v.temperature.marker.tone, 'grey')
  assert.equal(v.lamp, 'none'); assert.equal(v.vpd.value, null); assert.equal(v.vpd.marker, 'SEM LEITURA'); assert.equal(v.humidity.value, null)
})
