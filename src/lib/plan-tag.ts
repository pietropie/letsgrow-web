/**
 * Tag do plano no Início (UX item 29; Figma 2498:25532, web W13p 2498:26607, variantes T3 2498:26489, comportamento T4
 * 2498:26598). Os números são os mesmos do antigo cartão "Seu plano" (`planBandView`). Lib pura, testada em
 * tests/planTag.test.cjs. Sem texto de venda: perto do limite, só o ponto rosa e o item rosa.
 */
import type { PlanBandView } from "./home-v3";

export const NEAR_SHARE = 0.8;

export type TagMeter = { label: string; value: string; seg: { used: number; total: number } | null; pink: boolean };
export type PlanTagView = { name: string; free: boolean; near: boolean; meters: TagMeter[]; line: string | null };

const COUNTS = new Set(["PLANTAS", "AMBIENTES"]);

/**
 * Perto do limite (decisão do usuário, UX-CORRECOES §29, igual ao app): plantas e ambientes com 80 % ou mais, só quando
 * o limite é maior que 1 (1 de 1 fica cinza); o Bobby segue o `near_limit` e o `exhausted` do /usage (a marca do cartão).
 */
export function meterNear(m: PlanBandView["meters"][number]): boolean {
  if (COUNTS.has(m.label)) return !!m.seg && m.seg.total > 1 && m.seg.used / m.seg.total >= NEAR_SHARE;
  return m.mark === "near" || m.mark === "out";
}

const ALL: Record<string, string> = { PLANTAS: "Você usa todas as plantas do seu plano.", AMBIENTES: "Você usa todos os ambientes do seu plano." };

/**
 * A frase do popover, só com fato: no limite de plantas ou ambientes, "Você usa todas as…"; senão a linha de conversas
 * restantes do cartão. Nunca a oferta de plano.
 */
export function planTagView(name: string, planKey: string | null | undefined, band: PlanBandView): PlanTagView {
  const meters = band.meters.map(m => ({ label: m.label, value: m.value, seg: m.seg, pink: meterNear(m) }));
  const full = band.meters.find(m => m.seg && m.seg.total > 1 && m.seg.used >= m.seg.total && ALL[m.label]);
  return {
    name, free: (planKey ?? "").toLowerCase() === "free", near: meters.some(m => m.pink), meters,
    line: full ? ALL[full.label] : band.near,
  };
}
