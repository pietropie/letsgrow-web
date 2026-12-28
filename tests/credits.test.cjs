// Só da web: créditos por consumo (UX item 33), regras puras.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const c = require('../src/lib/credits.ts')

const est = { enabled: true, pricing: 'usage', available: 1240, tasks: [
  { task: 'chat_message', label: 'Mensagem ao Bobby', charged: true, estimate: 10, max: 40, sufficient: true },
  { task: 'photo_analysis', label: 'Análise de foto', charged: false, estimate: 8, max: 30, sufficient: true },
] }

test('estimates only count tasks that charge now', () => {
  const chat = c.taskEstimate(est, 'chat_message')
  assert.equal(chat.max, 40)
  assert.equal(c.taskEstimate(est, 'photo_analysis'), null)
  assert.equal(c.taskEstimate({ ...est, enabled: false }, 'chat_message'), null)
  assert.equal(c.costHint(chat, 'usage'), '≈ 10 créditos')
  assert.equal(c.costHint(chat, 'fixed'), '10 créditos')
  assert.equal(c.costHint(null, 'usage'), null)
})

test('numbers are grouped like the Figma', () => {
  assert.equal(c.groupDigits(1500), '1 500')
  assert.equal(c.groupDigits(1240), '1 240')
  assert.equal(c.groupDigits(38), '38')
  assert.equal(c.creditsWord(1), '1 crédito')
  assert.equal(c.renewDay('2027-01-01T03:00:00Z'), '1º de janeiro')
  assert.equal(c.renewDay(null), null)
})

test('home card: normal and low balance', () => {
  const chat = c.taskEstimate(est, 'chat_message')
  const ok = c.homeBobby(1240, chat, '2027-01-01T03:00:00Z', false)
  assert.equal(ok.low, false)
  assert.equal(ok.text, '≈ 124 perguntas. Renova em 1º de janeiro.')
  const low = c.homeBobby(38, chat, '2027-01-01T03:00:00Z', false)
  assert.equal(low.low, true)
  assert.equal(low.lowTag, 'Saldo baixo · ≈ 3 perguntas')
  assert.equal(low.text, 'Renova em 1º de janeiro. Se precisar antes, dá para comprar um pacote.')
  assert.equal(c.homeBobby(900, chat, null, true).low, true)
})

test('ledger rows show the reserve and the return', () => {
  const row = c.ledgerRow({ id: '1', type: 'task', title: 'Mensagem ao Bobby', amount: -10, status: 'captured', cost: 10, task_key: 'chat_message', task_ref: null, failure_reason: null, occurred_at: '2026-12-17T14:32:00', reserved: 40, pricing: 'usage' })
  assert.equal(row.meta, '17 dez · 14:32 · reservado 40, devolvido 30')
  assert.equal(row.amount, '−10')
  const pack = c.ledgerRow({ id: '2', type: 'purchase', title: 'Pacote 500 créditos', amount: 500, status: null, cost: null, task_key: null, task_ref: null, failure_reason: null, occurred_at: '2026-12-12T10:00:00' })
  assert.equal(pack.meta, '12 dez · compra')
  assert.equal(pack.amount, '+500')
  const plan = c.ledgerRow({ id: '3', type: 'grant_plan', title: 'Plano Jardineiro', amount: 1500, status: null, cost: null, task_key: null, task_ref: null, failure_reason: null, occurred_at: '2026-12-01T03:00:00' })
  assert.equal(plan.amount, '+1 500')
  assert.match(plan.meta, /créditos do mês$/)
})

test('402 insufficient credits, flat or inside detail', () => {
  assert.deepEqual(c.insufficient({ code: 'insufficient_credits', cost: 10, available: 4 }), { cost: 10, available: 4 })
  assert.deepEqual(c.insufficient({ detail: { code: 'insufficient_credits', cost: 10, available: 4 } }), { cost: 10, available: 4 })
  assert.equal(c.insufficient({ detail: { code: 'quote_required' } }), null)
  assert.equal(c.chargeDetail(10, 40), 'Reservado 40, cobrado 10, devolvido 30.')
  assert.equal(c.chargeDetail(40, 40), 'Cobrado 40 créditos.')
})

test('the reserve comes from the ledger, never from the estimate', () => {
  const item = (over) => ({ id: 'x', type: 'task', title: 'Mensagem ao Bobby', amount: -10, status: 'captured', cost: 10, task_key: 'chat_message', task_ref: 'c1', failure_reason: null, occurred_at: '2026-12-17T14:32:00Z', reserved: 25, ...over })
  const at = '2026-12-17T14:32:05Z'
  assert.equal(c.reservedFor([item({ occurred_at: '2026-12-16T14:32:00Z', reserved: 40 }), item({})], ['m1', 'c1'], 10, at), 25)
  assert.equal(c.reservedFor([item({ task_ref: 'c2' })], ['m1', 'c1'], 10, at), null)
  assert.equal(c.reservedFor(undefined, ['c1'], 10, at), null)
})

test('plans and packs lines', () => {
  const chat = c.taskEstimate(est, 'chat_message')
  assert.equal(c.perMonth(1500, chat), '≈ 150 perguntas por mês')
  assert.equal(c.perMonth(null, chat), null)
  assert.equal(c.packLine(500, chat, 365), '≈ 50 perguntas · vale por 12 meses')
})
