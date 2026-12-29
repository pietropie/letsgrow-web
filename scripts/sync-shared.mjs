#!/usr/bin/env node
/**
 * Copia a lógica pura do app mobile para src/shared/, com os testes dela.
 *
 *   node scripts/sync-shared.mjs            copia e lista o que mudou
 *   node scripts/sync-shared.mjs --check    só confere: sai com 1 se alguma cópia divergiu
 *   node scripts/sync-shared.mjs envCard    só os arquivos com esse nome (lib, types e testes)
 *
 * A fonte é ../letsgrow-mobile (pasta irmã) ou MOBILE_DIR. Nunca edite os arquivos de
 * src/shared/ à mão: mude no mobile e rode o script. Decisão em analise-2026-10-16/WEBAPP.md §2.6.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const mobile = resolve(process.env.MOBILE_DIR ?? join(root, '..', 'letsgrow-mobile'))
const check = process.argv.includes('--check')
const only = process.argv.slice(2).filter(a => !a.startsWith('--'))

/** Só arquivos sem React Native nem Expo. */
const LIB = [
  'accountFeatures', 'bobbyChanges', 'bobbyChat', 'bobbyOverview', 'carousel', 'chatStream', 'dates', 'diaryCalendar', 'diaryEntries',
  'envCard', 'equipmentForms', 'errors', 'exhaustDimmer', 'growEquipment', 'growHistory', 'homeClimate', 'hubProvisioning', 'lightDial',
  'lightSchedule', 'markdown', 'measurements', 'numericInput', 'phaseDay', 'plantFacts', 'plantIdentity',
]
const TYPES = ['api', 'bob', 'features']
/** Testes cujos requires estão todos entre os arquivos acima. */
const TESTS = [
  'accountFeatures', 'bobbyChanges', 'bobbyChat', 'bobbyOverview', 'carousel', 'chatStream', 'dates', 'diaryCalendar', 'diaryTimeline',
  'envCard', 'equipmentForms', 'errors', 'exhaustDimmer', 'growHistory', 'homeClimate', 'hubProvisioning', 'lightDial', 'lightSchedule',
  'measurements', 'numericInput', 'plantIdentity', 'plantsCalendar', 'screenFacts',
]

const header = (src) => `// Copiado de letsgrow-mobile/${src} por scripts/sync-shared.mjs. Não edite aqui.\n`

/** constants/theme.ts importa TextStyle do React Native só para tipar a tipografia. */
const webTheme = (text) => text
  .replace(/^import \{ TextStyle \} from 'react-native'\n/m, '')
  .replace(/ as TextStyle/g, '')

/** lib/envCard.ts tira dois tipos de componentes do React Native; aqui eles são declarados no próprio arquivo. */
const webEnvCard = (text) => text
  .replace(/^import type \{ MarkerTone \} from '\.\.\/components\/ui\/Panel'\n/m, "type MarkerTone = 'yellow' | 'pink' | 'green' | 'grey'\n")
  .replace(/^import type \{ EnvCardView \} from '\.\.\/components\/grows\/EnvCard'\n/m, '')
  .replace('}): EnvCardView {', '}) {')

/** types/api.ts tira o tipo dos anexos do chat de um arquivo do app; a web tem o dela. */
const webApi = (text) => text.replace("import('../lib/chatAttachments')", "import('../../lib/chat-attachments')")

const jobs = [
  ...LIB.map(n => [`lib/${n}.ts`, `src/shared/lib/${n}.ts`, n === 'envCard' ? webEnvCard : undefined]),
  ...TYPES.map(n => [`types/${n}.ts`, `src/shared/types/${n}.ts`, n === 'api' ? webApi : undefined]),
  ['constants/theme.ts', 'src/shared/constants/theme.ts', webTheme],
  ...TESTS.map(n => [`tests/${n}.test.cjs`, `tests/${n}.test.cjs`, t => t.replaceAll("'../lib/", "'../src/shared/lib/")]),
].filter(([from]) => !only.length || only.some(n => from.endsWith(`/${n}.ts`) || from.endsWith(`/${n}.test.cjs`)))

if (!existsSync(join(mobile, 'lib'))) {
  console.error(`Não achei o app mobile em ${mobile}. Defina MOBILE_DIR.`)
  process.exit(2)
}

const changed = []
for (const [from, to, transform] of jobs) {
  const raw = readFileSync(join(mobile, from), 'utf8').replace(/\r\n/g, '\n')
  const body = (from.endsWith('.cjs') ? `// Copiado de letsgrow-mobile/${from} por scripts/sync-shared.mjs.\n` : header(from)) + (transform ? transform(raw) : raw)
  const target = join(root, to)
  const current = existsSync(target) ? readFileSync(target, 'utf8') : null
  if (current === body) continue
  changed.push(to)
  if (!check) {
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, body)
  }
}

if (changed.length === 0) console.log('src/shared/ igual ao mobile.')
else console.log(`${check ? 'Diferente do mobile' : 'Atualizado'} (${changed.length}):\n  ${changed.join('\n  ')}`)
process.exit(check && changed.length ? 1 : 0)
