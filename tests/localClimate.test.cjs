// Só da web: a temperatura de fora no cartão do ambiente sem leitura (UX item 36).
process.env.TZ = 'America/Sao_Paulo'
require('node:module').registerHooks({ resolve: (spec, ctx, next) => { try { return next(spec, ctx) } catch (e) { if (spec.startsWith('.')) return next(spec + '.ts', ctx); throw e } } })
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { localClimate, wantsLocalClimate } = require('../src/lib/local-climate.ts')
const now = new Date('2026-12-29T14:40:00-03:00')
const place = { lat: -22.9, lon: -47.06, status: 'active' }
const weather = (temperature, fetched_at = '2026-12-29T14:30:00-03:00') => ({ temperature, fetched_at })
const none = { value: null, caption: 'SEM LEITURA', spoken: 'Temperatura sem leitura', noPlace: false }

test('no reading and a place: the temperature outside, labelled and told apart by the screen reader', () => {
  assert.deepEqual(localClimate(place, null, weather(26.6), now), {
    value: 27, caption: 'LÁ FORA · 14:30', spoken: 'Sem leitura de temperatura no ambiente. Clima do local, lá fora: 27 graus, 14:30', noPlace: false,
  })
})

test('a reading always wins, zero included, and the weather is not asked', () => {
  for (const v of [0, 24.5]) {
    assert.equal(wantsLocalClimate(place, v), false)
    assert.equal(localClimate(place, v, weather(30), now), null)
  }
})

test('no place: offers to set it; a field the API did not send does not', () => {
  const g = { lat: null, lon: null, status: 'active' }
  assert.equal(wantsLocalClimate(g, null), false)
  assert.deepEqual(localClimate(g, null, null, now), { ...none, noPlace: true })
  assert.deepEqual(localClimate({}, null, null, now), none)
})

test('an archived environment is neither asked nor offered a place', () => {
  for (const g of [{ ...place, status: 'abandoned' }, { lat: null, lon: null, status: 'abandoned' }]) {
    assert.equal(wantsLocalClimate(g, null), false)
    assert.deepEqual(localClimate(g, null, weather(30), now), none)
  }
})

test('loading, error, a broken answer or weather over one hour old keep "sem leitura"', () => {
  for (const w of [undefined, null, weather(null), weather(NaN), weather(30, null), weather(30, '2026-12-29T13:00:00-03:00')])
    assert.deepEqual(localClimate(place, null, w, now), none)
})
