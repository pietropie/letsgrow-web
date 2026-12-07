// Só da web: tag do plano no Início (UX item 29; Figma T3/T4).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const t = require('../src/lib/plan-tag.ts')

const meter = (label, used, total, mark = null) => ({ label, value: total == null ? String(used) : `${used} de ${total}`, fill: null, mark, detail: null, seg: total == null ? null : { used, total } })
const band = (meters, near = null) => ({ meters, near, offer: { text: 'O Cultivador cobre…', button: 'Ver o plano' } })

test('paid plan away from the limits: dark tag, no dot', () => {
  const v = t.planTagView('Jardineiro', 'jardineiro', band([meter('PLANTAS', 1, 2), meter('AMBIENTES', 1, 1 + 2), meter('BOBBY NO MÊS', 1, 4)]))
  assert.equal(v.free, false)
  assert.equal(v.near, false)
  assert.equal(v.line, null)
})

test('plants and grows: 80 % or more turns pink, only when the limit is above 1', () => {
  const v = t.planTagView('Jardineiro', 'jardineiro', band([meter('PLANTAS', 2, 2), meter('AMBIENTES', 1, 1, 'limit'), meter('BOBBY NO MÊS', 3, 4)]))
  assert.deepEqual(v.meters.map(m => m.pink), [true, false, false])
  assert.equal(v.near, true)
  assert.equal(v.line, 'Você usa todas as plantas do seu plano.')
  assert.equal(t.meterNear(meter('PLANTAS', 4, 5)), true)
  assert.equal(t.meterNear(meter('PLANTAS', 3, 5)), false)
})

test('1 of 1 stays grey: no dot and no sentence', () => {
  const v = t.planTagView('Free', 'free', band([meter('PLANTAS', 1, 1, 'limit'), meter('AMBIENTES', 1, 1, 'limit'), meter('BOBBY NO MÊS', 1, 4)]))
  assert.equal(v.near, false)
  assert.equal(v.line, null)
})

test('Bobby follows near_limit and exhausted from /usage, not the 80 % count', () => {
  assert.equal(t.meterNear(meter('BOBBY NO MÊS', 4, 5)), false)
  assert.equal(t.meterNear(meter('BOBBY NO MÊS', 1, 4, 'near')), true)
  assert.equal(t.meterNear(meter('BOBBY NO MÊS', 4, 4, 'out')), true)
})

test('the card mark counts as near; no sales text ever', () => {
  const v = t.planTagView('Free', 'free', band([meter('PLANTAS', 0, 1), meter('AMBIENTES', 0, 1), meter('BOBBY NO MÊS', 1, 4, 'near')], 'Restam 3 conversas com o Bobby até 1 jan.'))
  assert.equal(v.free, true)
  assert.equal(v.near, true)
  assert.equal(v.line, 'Restam 3 conversas com o Bobby até 1 jan.')
  assert.equal(JSON.stringify(v).includes('Cultivador'), false)
})

test('unlimited meters never turn pink', () => {
  const v = t.planTagView('Grower Pro', 'grower_pro', band([meter('PLANTAS', 40, null), meter('AMBIENTES', 3, null), meter('BOBBY NO MÊS', 10, null)]))
  assert.equal(v.near, false)
})
