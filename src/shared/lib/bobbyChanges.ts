// Copiado de letsgrow-mobile/lib/bobbyChanges.ts por scripts/sync-shared.mjs. Não edite aqui.
/**
 * What Bobby keeps up to date on a plant (UX item 35): the phase it asks to confirm, the estimates it changed and the
 * suggested targets of an environment with plants in different phases. Pure: the web copies it.
 * Two rules: a likely phase is never shown as registered, and Bobby never proposes the harvest.
 */
import { dayMonthSlash, dayMonthTime, daysSinceDate, formatBrDate, parseBrDate, shortDayMonth } from './dates'
import { FLOWERING_START, flowersWithoutFlip } from './plantFacts'
import type { BobbyChange, IdealRangesResponse, PhaseMixItem, PhaseProposal } from '../types/api'

// ── The phase to confirm (BA·A2, BA·A3) ──────────────────────────────────────────────────────────────────────────

const REGISTERED: Record<string, string> = {
  germination: 'Germinação', seedling: 'Muda', veg: 'Vegetativa', flower: 'Floração', late_flower: 'Floração final',
  harvest: 'Colheita', drying: 'Secagem', curing: 'Cura',
}
export type ProposalView = { title: string; reason: string; dateLabel: string; date: string; registered: string }
/** `phaseStart`: the start of the registered phase, when known. */
export function proposalView(p: PhaseProposal, plant: { strain_type: string }, growType: string | null | undefined, phaseStart: string | null): ProposalView {
  const flowering = p.to_phase === 'flower' && (p.style === 'question' || flowersWithoutFlip(plant.strain_type, growType))
  const from = REGISTERED[p.from_phase]
  const since = from ? dayMonthSlash(phaseStart) : null
  return {
    title: p.title, reason: p.reason, dateLabel: flowering ? FLOWERING_START : 'Data da mudança', date: formatBrDate(p.suggested_date),
    registered: `Fase registrada hoje: ${from ? `${from}${since ? `, desde ${since}` : ''}` : 'nenhuma'}.`,
  }
}

/** The typed date, between `min_date` (null when germination is unknown) and today. The suggested date is always accepted. */
export function proposalDate(text: string, p: Pick<PhaseProposal, 'suggested_date' | 'min_date'>): { date: string } | { error: string } {
  // The server counts days in Brasília; a device in another time zone may still be on the day before.
  if (text.trim() === formatBrDate(p.suggested_date)) return { date: p.suggested_date }
  const date = parseBrDate(text)
  if (!date || date === 'invalid' || (p.min_date && date < p.min_date))
    return { error: p.min_date ? `Use uma data entre ${formatBrDate(p.min_date)} e hoje, no formato DD/MM/AAAA.` : 'Use uma data até hoje, no formato DD/MM/AAAA.' }
  return { date }
}

// ── The estimates Bobby changed (BA·A4, A5, A7, A8) ──────────────────────────────────────────────────────────────

export type ChangeView = { title: string; spoken: string; reason: string; when: string | null; canUndo: boolean; tag: string | null }
export function changeView(c: BobbyChange): ChangeView {
  const days = typeof c.old_value === 'number' && typeof c.new_value === 'number'
  return {
    title: `Estimativa: ${days ? `${c.old_value} → ${c.new_value} dias` : `${c.old_label.toLowerCase()} → ${c.new_label.toLowerCase()}`}`,
    spoken: `Estimativa: de ${c.old_label.toLowerCase()} para ${c.new_label.toLowerCase()}`,
    reason: c.reason, when: dayMonthTime(c.created_at), canUndo: c.can_undo && !c.undone_at,
    tag: c.undone_at ? `Desfeita em ${dayMonthSlash(c.undone_at)}` : c.origin === 'person' ? 'Informado por você' : null,
  }
}

const day = (iso: string, now: Date) => { const n = daysSinceDate(iso, now); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : shortDayMonth(iso) }
export type ChangeBlock = { kind: 'adjusted' | 'undone'; kicker: string; title: string; spoken: string; reason: string | null; undoId: string | null }
/**
 * The block inside the FASE card. A change that came from the person's own data only shows in "Mudanças do Bobby";
 * an undone one shows on the day it was undone.
 */
export function changeBlock(c: BobbyChange | null | undefined, now = new Date()): ChangeBlock | null {
  if (!c || c.field !== 'cycle_total_days' || c.origin === 'person') return null
  if (c.undone_at) {
    if (daysSinceDate(c.undone_at, now) > 0) return null
    const title = c.old_value == null ? 'A planta voltou a ficar sem estimativa.' : `A estimativa voltou para ${c.old_label}.`
    return { kind: 'undone', kicker: 'Ajuste desfeito · hoje', title, spoken: title, reason: null, undoId: null }
  }
  const v = changeView(c)
  return { kind: 'adjusted', kicker: `Ajuste do Bobby · ${day(c.created_at, now)}`, title: v.title, spoken: v.spoken, reason: c.reason, undoId: v.canUndo ? c.id : null }
}

/** 409: the proposal or the change is no longer the current one (answered on another device, or newer data). */
export const STALE_PROPOSAL = 'Esta pergunta não vale mais: a planta mudou desde que ela apareceu. Os dados abaixo já são os atuais.'
export const STALE_CHANGE = 'Este ajuste não pode mais ser desfeito: a estimativa já mudou de novo. Os dados mostrados já são os atuais.'
export const isStale = (e: unknown) => [404, 409].includes((e as { response?: { status?: number } })?.response?.status ?? 0)

// ── Plants in different phases (BA·A9) ───────────────────────────────────────────────────────────────────────────

const IN_PHASE: Record<string, string> = {
  germination: 'germinação', seedling: 'muda', veg: 'vegetativo', flower: 'floração', late_flower: 'fim da floração',
  harvest: 'colheita', drying: 'secagem', curing: 'cura',
}
const phaseName = (p: string) => IN_PHASE[p] ?? p
function who(m: PhaseMixItem): string {
  const names = m.plants.map(p => p.name)
  const subject = names.length === 1 ? `A ${names[0]}` : names.length === 2 ? `A ${names[0]} e a ${names[1]}` : `Outras ${m.count} plantas`
  // By age only: said as a guess, never as the registered phase.
  const verb = m.estimated === m.count ? (m.count === 1 ? 'parece estar' : 'parecem estar') : m.count === 1 ? 'está' : 'estão'
  const part = m.estimated > 0 && m.estimated < m.count ? ` (${m.estimated} pela idade)` : ''
  return `${subject} ${verb} em ${phaseName(m.phase)}${part}.`
}
/**
 * "Metas para floração (2 de 3 plantas). A Aurora está em muda." Only with suggested targets (at least one range not
 * set by the person) and plants in different phases; null otherwise and with an older backend.
 */
export function phaseMixLine(r: IdealRangesResponse | null | undefined): string | null {
  const mix = r?.phase_mix ?? []
  if (!r?.phase || mix.length < 2 || !r.ranges?.some(x => x.source === 'phase')) return null
  const lead = mix.find(m => m.phase === r.phase)
  const total = mix.reduce((n, m) => n + m.count, 0)
  const age = lead && lead.estimated === lead.count ? ', pela idade' : ''
  return [`Metas para ${phaseName(r.phase)}${lead ? ` (${lead.count} de ${total} plantas${age})` : ''}.`, ...mix.filter(m => m !== lead).map(who)].join(' ')
}
