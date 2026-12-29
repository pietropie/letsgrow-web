const { test } = require('node:test')
const assert = require('node:assert/strict')
const { filterStrains, findStrain, strainMenu, strainLine, suggestedType } = require('../src/lib/strain-list.ts')
const s = (name, x = {}) => ({ id: name, name, strain_type: 'photo', genetics: 'indica', image_url: null, ...x })
const list = ['Amnesia Haze', 'Blue Dream Cake', 'Blueberry', 'Gelato 41', 'Maçã Verde', 'Northern Blue'].map(n => s(n))
const names = r => r.map(x => x.name)

test('empty text: "Não sei" on top and the whole list', () => {
  const m = strainMenu(list, '  ')
  assert.equal(m.heading, 'Variedades de A a Z')
  assert.equal(m.options[0].kind, 'unknown')
  assert.equal(m.options.length, list.length + 1)
})

test('typing filters locally, ignoring case and accents, names that start with it first', () => {
  assert.deepEqual(names(filterStrains(list, 'BLUE')), ['Blue Dream Cake', 'Blueberry', 'Northern Blue'])
  assert.deepEqual(names(filterStrains(list, 'maca')), ['Maçã Verde'])
  const m = strainMenu(list, 'blue')
  assert.equal(m.heading, '3 encontradas')
  assert.deepEqual(m.options.at(-1), { kind: 'custom', key: 'custom', name: 'blue' })
})

test('exact name comes first and hides "use as written"', () => {
  const m = strainMenu(list, 'blueberry ')
  assert.equal(m.heading, '1 encontrada')
  assert.equal(m.options.some(o => o.kind === 'custom'), false)
  assert.equal(findStrain(list, ' BLUEberry').id, 'Blueberry')
  assert.equal(findStrain(list, 'blue'), null)
  assert.equal(findStrain(undefined, 'x'), null)
})

test('nothing found keeps the written name', () => {
  const m = strainMenu(list, 'minha genética')
  assert.equal(m.heading, 'Nenhuma encontrada')
  assert.deepEqual(m.options, [{ kind: 'custom', key: 'custom', name: 'minha genética' }])
})

test('nicknames come from the API search, without repeating and keeping the loaded item', () => {
  const extra = [s('Amnesia Haze', { image_url: 'nova' }), s('Blueberry')]
  const r = filterStrains(list, 'blueb', extra)
  assert.deepEqual(names(r), ['Blueberry', 'Amnesia Haze'])
  assert.equal(r[1].image_url, null)
})

test('subtitle and suggestion', () => {
  assert.equal(strainLine(s('x')), 'Indica')
  assert.equal(strainLine(s('x', { genetics: 'hybrid', strain_type: 'auto' })), 'Híbrida · Automática')
  assert.equal(strainLine(s('x', { genetics: null })), '')
  assert.equal(suggestedType(null), null)
  assert.equal(suggestedType(s('x', { strain_type: null })), null)
  assert.equal(suggestedType(s('x', { strain_type: 'auto' })), 'auto')
})
