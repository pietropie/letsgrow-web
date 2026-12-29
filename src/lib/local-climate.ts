import { needsOutside, temperatureView } from "../shared/lib/envCard";
import type { Weather } from "../shared/lib/homeClimate";

/**
 * Sem leitura de temperatura, o cartão do ambiente mostra a de fora (UX item 36), com a regra e os textos do app
 * (shared/lib/envCard.ts). Só exibição: o valor nunca entra em VPD, faixa, "Precisa de atenção", histórico nem formulários.
 */
type Place = { lat?: number | null; lon?: number | null; status?: string };
/** O mostrador de temperatura sem leitura. `value` null = "SEM LEITURA"; `noPlace` = oferecer "DEFINIR LOCAL". */
export type LocalClimate = { value: number | null; caption: string; spoken: string; noPlace: boolean };

const inUse = (grow: Place | null | undefined): grow is Place => !!grow && grow.status !== "abandoned";

/** Só pede o clima quando ele vai aparecer: sem leitura (manual ou de sensor), com local e num ambiente em uso. */
export function wantsLocalClimate(grow: Place | null | undefined, reading: number | null | undefined): boolean {
  return inUse(grow) && needsOutside({ value: reading ?? null }, grow);
}

/** null com leitura: o mostrador segue como sempre. Ambiente arquivado fica em "SEM LEITURA", sem oferecer local. */
export function localClimate(grow: Place | null | undefined, reading: number | null | undefined, weather: Pick<Weather, "temperature" | "fetched_at"> | null | undefined, now = new Date()): LocalClimate | null {
  if (reading != null) return null;
  const v = temperatureView({ value: null }, null, inUse(grow) ? grow : {}, weather, now);
  return { value: v.value, caption: v.marker.label, spoken: v.spoken, noPlace: v.noPlace };
}
