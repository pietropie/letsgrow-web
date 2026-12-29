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
  /** Bolinhas cheias, de 0 a DOTS. */
  dots: number;
  /** Fase provável pela idade, só sem fase registrada. A tela sempre a marca como "Fase provável". */
  likelyPhase: string | null;
};

export const DOTS = 28;
const dots = (day: number, total: number) => Math.min(DOTS, Math.max(1, Math.round((day / total) * DOTS)));

export function phaseCardView(input: { phase: string; phaseDays: number | null; flowerDays: number | null; cycle: CycleFields | null | undefined }): PhaseCardView {
  const { phaseDays, cycle } = input;
  const unknown = !input.phase || input.phase === "unknown";
  const day = cycle?.cycle_day ?? null;
  if (day == null) {
    // Sem o dia do ciclo (API antiga ou planta sem germinação): como antes, só a floração tem duração cadastrada.
    const total = input.phase === "flower" && phaseDays != null && input.flowerDays ? input.flowerDays : null;
    return {
      title: phaseDays == null ? null : total ? `Dia ${phaseDays} de ${total}` : `Dia ${phaseDays}`, time: phaseDays,
      days: total ? `${phaseDays} de ${total}` : "sem estimativa", dots: total ? dots(phaseDays!, total) : 0, likelyPhase: null,
    };
  }
  const total = cycle?.cycle_total_days || null;
  const past = !!cycle?.cycle_past_estimate;
  return {
    title: phaseDays == null ? null : `Dia ${phaseDays}`,
    time: phaseDays ?? (unknown ? day : null),
    days: past ? `${day} ${day === 1 ? "dia" : "dias"} · passou da estimativa` : total ? `${day} de ${total} · estimativa` : "sem estimativa",
    dots: past ? DOTS : total ? dots(day, total) : 0,
    likelyPhase: unknown ? cycle?.phase_estimate ?? null : null,
  };
}
