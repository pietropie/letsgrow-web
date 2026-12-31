/**
 * Cartão FASE da ficha da planta (UX item 35). Regras puras: tests/plantCycle.test.cjs.
 * O dia da fase (o que a pessoa registrou) e o dia do ciclo (desde a germinação, com a duração estimada pelo backend) são
 * contagens diferentes: o título e TEMPO falam da fase, DIAS fala do ciclo.
 */

/** Campos do item 35 em /plants/{id} e nos summaries; ausentes até o deploy. `cycle_basis` é interno: não vai para a tela. */
export type CycleFields = {
  cycle_day?: number | null; cycle_total_days?: number | null; cycle_past_estimate?: boolean;
  phase_estimate?: string | null;
};

export type PhaseCardView = {
  /** Etiqueta do título: "Dia 22"; null sem o início da fase. */
  title: string | null;
  /** Número de TEMPO; null vira "—". */
  time: number | null;
  /** Texto de DIAS. */
  days: string;
  /** Uma bolinha por dia: quantas o cartão desenha e quantas estão cheias. */
  totalDots: number;
  dots: number;
  /** Fase provável pela idade, só sem fase registrada. A tela sempre a marca como "Fase provável". */
  likelyPhase: string | null;
};

/** Sem estimativa não há total: estas bolinhas, todas vazias. */
export const EMPTY_DOTS = 28;
/** Teto de `cycle_total_days` no backend: um valor absurdo não quebra a tela. */
export const MAX_DOTS = 200;
/** "4 de 90": 90 bolinhas, 4 cheias. */
function dayDots(day: number, total: number | null) {
  if (!total) return { totalDots: EMPTY_DOTS, dots: 0 };
  const totalDots = Math.min(MAX_DOTS, total);
  return { totalDots, dots: Math.min(totalDots, Math.max(0, day)) };
}

export function phaseCardView(input: { phase: string; phaseDays: number | null; flowerDays: number | null; cycle: CycleFields | null | undefined }): PhaseCardView {
  const { phaseDays, cycle } = input;
  const unknown = !input.phase || input.phase === "unknown";
  const day = cycle?.cycle_day ?? null;
  if (day == null) {
    // Sem o dia do ciclo (API antiga ou planta sem germinação): como antes, só a floração tem duração cadastrada.
    const total = input.phase === "flower" && phaseDays != null && input.flowerDays ? input.flowerDays : null;
    return {
      title: phaseDays == null ? null : total ? `Dia ${phaseDays} de ${total}` : `Dia ${phaseDays}`, time: phaseDays,
      days: total ? `${phaseDays} de ${total}` : "sem estimativa", ...dayDots(phaseDays ?? 0, total), likelyPhase: null,
    };
  }
  const total = cycle?.cycle_total_days || null;
  const past = !!cycle?.cycle_past_estimate;
  return {
    title: phaseDays == null ? null : `Dia ${phaseDays}`,
    time: phaseDays ?? (unknown ? day : null),
    days: past ? `${day} ${day === 1 ? "dia" : "dias"} · passou da estimativa` : total ? `${day} de ${total} · estimativa` : "sem estimativa",
    // Passou da estimativa: todas cheias. O backend não manda mais o total, então são os dias vividos.
    ...(past ? dayDots(total ?? day, total ?? day) : dayDots(day, total)),
    likelyPhase: unknown ? cycle?.phase_estimate ?? null : null,
  };
}
