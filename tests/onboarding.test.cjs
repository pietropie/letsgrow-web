// Só da web: onboarding animado (UX item 31), regras puras.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const o = require('../src/lib/onboarding.ts')

test('the estimate step only shows with type and date', () => {
  assert.equal(o.nextStep('plant', { strainType: 'photo', startDate: '2026-11-01' }), 'estimate')
  assert.equal(o.nextStep('plant', { strainType: 'unknown', startDate: '2026-11-01' }), 'hub')
  assert.equal(o.nextStep('plant', { strainType: 'auto', startDate: null }), 'hub')
  assert.equal(o.prevStep('hub', { strainType: 'auto' }), 'plant')
  assert.equal(o.prevStep('hub', { strainType: 'auto', startDate: '2026-11-01' }), 'estimate')
  assert.equal(o.nextStep('summary', {}), null)
})

test('18+ is required; plant type and date are optional', () => {
  assert.equal(o.canContinue('age', { adult: false }), false)
  assert.equal(o.canContinue('age', { adult: true }), true)
  assert.equal(o.canContinue('name', { name: '  ' }), false)
  assert.equal(o.canContinue('plant', {}), true)
})

test('estimate: week from the start date and the harvest month, marked as an estimate by the screen', () => {
  const today = new Date(2026, 11, 10)
  assert.deepEqual(o.estimate({ strainType: 'photo', startDate: '2026-11-08' }, today), { week: 5, harvestMonth: 'março' })
  assert.deepEqual(o.estimate({ strainType: 'auto', startDate: '2026-12-10' }, today), { week: 1, harvestMonth: 'fevereiro' })
  assert.equal(o.estimate({ strainType: 'auto', startDate: '2027-01-01' }, today), null)
  assert.equal(o.estimate({ strainType: 'unknown', startDate: '2026-11-08' }, today), null)
})

test('speech uses the name; karaoke words keep the strong part first', () => {
  assert.deepEqual(o.speech('hello', { name: 'Ana' }), ['Que bom te conhecer, Ana!', ''])
  const w = o.words(['Oi! Eu sou o Bobby.', 'Em dois minutos'])
  assert.equal(w.length, 8)
  assert.equal(w[0].strong, true)
  assert.equal(w[7].strong, false)
})

test('summary: grow from the answer, plan ordered by the goal', () => {
  const s = o.summary({ growType: 'indoor', strainType: 'photo', startDate: '2026-11-08', hub: 'agora_nao', goal: 'registrar_cultivo' }, new Date(2026, 11, 10))
  assert.equal(s.grow, 'Meu indoor · indoor')
  assert.equal(s.plant, 'Fotoperiódica · semana 5')
  assert.equal(s.hub, 'Agora não · dá para adicionar depois')
  assert.equal(s.plan[0], 'Registrar a primeira nota com foto')
  assert.equal(o.summary({ goal: 'controlar_ambiente', hub: 'tenho' }, new Date()).plan[0], 'Adicionar o seu Hub ao ambiente')
  assert.equal(o.growName('greenhouse'), 'Minha estufa')
})

test('storage: only the agreed keys survive; PATCH body only with answers', () => {
  const s = o.parseStored(JSON.stringify({ v: 1, step: 'goal', done: true, answers: { name: 'Ana', goal: 'hackear', hub: 'tenho', startDate: 'ontem', growType: 'indoor' } }))
  assert.deepEqual(s.answers, { name: 'Ana', hub: 'tenho', growType: 'indoor' })
  assert.equal(s.step, 'goal')
  assert.equal(o.parseStored('{'), null)
  assert.deepEqual(o.onboardingBody({ experience: 'algum', hub: 'agora_nao', goal: 'aprender_basico' }), { grow_experience: 'algum', grow_goal: 'aprender_basico', hub_interest: 'agora_nao' })
  // até o deploy, o PATCH /users/me ignora os campos: só vale como gravado quando eles voltam iguais
  assert.equal(o.onboardingSaved({ grow_goal: 'aprender_basico' }, { email: 'x', grow_goal: 'aprender_basico' }), true)
  assert.equal(o.onboardingSaved({ grow_goal: 'aprender_basico' }, { email: 'x' }), false)
  assert.equal(o.onboardingSaved({ grow_goal: 'aprender_basico' }, null), false)
})

test('plan from the landing goes along to sign-up and sign-in', () => {
  assert.equal(o.withPlan('/criar-conta', { plano: 'jardineiro', periodo: 'yearly' }), '/criar-conta?plano=jardineiro&periodo=yearly')
  assert.equal(o.withPlan('/entrar', { plano: null }), '/entrar')
  assert.equal(o.withPlan('/entrar', { plano: '../x' }), '/entrar')
})
