/**
 * O Bobby mantém a planta atualizada (UX item 35, parte 2). Regras puras: tests/bobbyUpdates.test.cjs.
 * A fase só muda quando a pessoa confirma; a estimativa do ciclo muda sozinha, com histórico e "Desfazer". Todos os campos
 * são opcionais até o deploy do backend: sem eles, nada novo aparece.
 */

import { flowersWithoutFlip } from "../shared/lib/plantFacts";
import type { BobbyChange, PhaseProposal } from "../shared/types/api";

/** O que /plants/{id} e os resumos passam a mandar. */
export type BobbyUpdates = { harvest_estimate_date?: string | null; phase_proposal?: PhaseProposal | null; last_bobby_change?: BobbyChange | null };

const pad = (n: number) => String(n).padStart(2, "0");
/** O dia local, "2026-12-29". */
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * O campo da data: em automática e ao ar livre não existe flip, então a floração começa ("Início da floração"). A sugestão
 * nunca passa de hoje no relógio de quem vê; sem germinação, não há data mínima.
 */
export function proposalForm(p: PhaseProposal, plant: { strain_type?: string | null }, growType: string | null | undefined, today = isoDay()) {
  const natural = p.style === "question" || flowersWithoutFlip(plant.strain_type, growType);
  return {
    label: p.to_phase === "flower" && natural ? "Início da floração" : "Data da mudança",
    initial: p.suggested_date > today ? today : p.suggested_date,
    min: p.min_date ?? undefined, max: today,
  };
}

/** null quando a data serve. */
export function proposalDateError(date: string, min: string | undefined, max: string): string | null {
  if (!date) return "Informe a data.";
  if (date > max || (min && date < min)) return min ? "Escolha uma data entre a germinação e hoje." : "Escolha uma data até hoje.";
  return null;
}

const ASK: Record<string, string> = { germination: "está germinando?", seedling: "já é muda?", veg: "entrou em vegetativo?", flower: "entrou em floração?" };
/** No máximo estas linhas de fase em "Precisa de atenção"; a contagem do cartão inclui todas. */
export const MAX_PHASE_LINES = 3;
export type AttentionLine = { key: string; title: string; tag: string; meta: string };

/** Uma linha por planta com pedido aberto, depois do ambiente e da rega e antes dos avisos do Bobby. */
export function withPhaseLines<T extends AttentionLine>(items: T[], total: number, plants: { id: string; name: string; proposal: PhaseProposal | null | undefined }[]) {
  const asked = plants.filter(p => p.proposal && ASK[p.proposal.to_phase]);
  const lines = asked.slice(0, MAX_PHASE_LINES).map(p => ({
    key: `phase-${p.id}`, tag: "FASE" as const, title: `${p.name} ${ASK[p.proposal!.to_phase]}`, meta: "estimativa do Bobby · falta confirmar", plantId: p.id,
  }));
  const at = items.reduce((last, item, i) => (item.tag === "BOBBY" ? last : i + 1), 0);
  return { items: [...items.slice(0, at), ...lines, ...items.slice(at)], total: total + asked.length };
}

/** "Estimativa: 90 → 97 dias"; sem um dos lados, o rótulo do servidor ("Sem estimativa → 97 dias"). */
export function changeTitle(c: BobbyChange): string {
  const from = c.old_label.endsWith(" dias") && c.new_label.endsWith(" dias") ? c.old_label.slice(0, -5) : c.old_label;
  return `Estimativa: ${from} → ${c.new_label}`;
}

export function undoneText(c: BobbyChange): string {
  return c.old_value == null ? "A planta voltou a ficar sem estimativa." : `A estimativa voltou para ${c.old_label}.`;
}

/** A colheita estimada só aparece de hoje em diante. */
export function harvestEstimate(date: string | null | undefined, today = isoDay()): string | null {
  return date && date >= today ? date : null;
}
