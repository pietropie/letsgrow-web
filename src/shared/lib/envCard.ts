// Copiado de letsgrow-mobile/lib/envCard.ts por scripts/sync-shared.mjs. Não edite aqui.
// The environment card in the panel (UX items 22 and 23b). Pure: the screens pass the grow, its latest readings, the
// schedule and the attention items, and get the card's words and marker colours. No value is estimated. One exception,
// only on the display (UX item 36): without a temperature reading, it shows the weather outside, named as such
// ("LÁ FORA"). That value is never a reading: it stays out of the range, the lamp, the VPD, the attention and forms.
import type { AttentionItem, Weather } from './homeClimate'
import { RH_MARGIN, STALE_MS, TEMP_MARGIN, stamp, whole } from './homeClimate'
import { dialProgress, durationLabel, formatClock } from './lightSchedule'
type MarkerTone = 'yellow' | 'pink' | 'green' | 'grey'

type Reading = { value: number | null; source?: string | null; observed_at?: string | null }
const TYPE: Record<string, string> = { indoor: 'INDOOR', outdoor: 'EXTERNO', greenhouse: 'ESTUFA' }

/**
 * Where a reading came from (panel rule 2): "SENSOR · HÁ 4 MIN" in green only for a live sensor reading (within the
 * stale window), "MANUAL · 12:17" in grey, "SEM LEITURA" in grey. A reading out of the defined target replaces it with
 * "ACIMA DA FAIXA" / "ABAIXO DA FAIXA" in pink (one coloured marker per reading).
 */
export function readingMarker(r: Reading, target: number | null | undefined, margin: number, now = new Date()): { label: string; tone: MarkerTone } {
  if (r.value == null) return { label: 'SEM LEITURA', tone: 'grey' }
  if (target != null && Math.abs(r.value - target) > margin) return { label: r.value > target ? 'ACIMA DA FAIXA' : 'ABAIXO DA FAIXA', tone: 'pink' }
  const at = r.observed_at ? new Date(r.observed_at) : null
  const age = at && !isNaN(at.getTime()) ? now.getTime() - at.getTime() : null
  if (r.source === 'sensor') {
    if (age != null && age <= STALE_MS) {
      const min = Math.max(0, Math.round(age / 60000))
      return { label: `SENSOR · ${min < 60 ? `HÁ ${min} MIN` : stamp(r.observed_at, now)}`, tone: 'green' }
    }
    return { label: `SENSOR · ${stamp(r.observed_at, now) ?? ''}`.trim(), tone: 'grey' }
  }
  return { label: [r.source === 'manual' ? 'MANUAL' : 'REGISTRO', stamp(r.observed_at, now)].filter(Boolean).join(' · '), tone: 'grey' }
}

/** The words of item 36, in one place. */
export const OUTSIDE = { tag: 'LÁ FORA', noPlace: 'Sem local definido.', setPlace: 'Definir local' }
/** Older weather is not shown as the temperature of now (the backend's tips use the same hour). */
const OUTSIDE_MAX_MS = 60 * 60_000

type Place = { lat?: number | null; lon?: number | null }
/** The weather is only asked for without a temperature reading, and when the environment has a place. */
export const needsOutside = (temperature: Reading, place: Place) => temperature.value == null && place.lat != null && place.lon != null

export type TemperatureView = { value: number | null; marker: { label: string; tone: MarkerTone }; spoken: string; outside: boolean; noPlace: boolean }
/**
 * The temperature display (item 36, Figma TF·A4/A5): the reading always wins; without one, the weather outside in
 * grey, never against the target; without weather, "SEM LEITURA"; without a place, also the way to set it.
 */
export function temperatureView(r: Reading, target: number | null | undefined, place: Place, weather: Pick<Weather, 'temperature' | 'fetched_at'> | null | undefined, now = new Date()): TemperatureView {
  const marker = readingMarker(r, target, TEMP_MARGIN, now)
  if (r.value != null) return { value: r.value, marker, spoken: `Temperatura ${r.value}`, outside: false, noPlace: false }
  const at = weather?.fetched_at ? new Date(weather.fetched_at).getTime() : NaN
  if (needsOutside(r, place) && weather && Number.isFinite(weather.temperature) && now.getTime() - at <= OUTSIDE_MAX_MS) {
    const time = stamp(weather.fetched_at, now), value = whole(weather.temperature)
    return { value, marker: { label: `${OUTSIDE.tag} · ${time}`, tone: 'grey' }, outside: true, noPlace: false,
      spoken: `Sem leitura de temperatura no ambiente. Clima do local, lá fora: ${value} graus, ${time}` }
  }
  // undefined = the API did not say; only a place known to be missing offers to set it.
  return { value: null, marker, spoken: 'Temperatura sem leitura', outside: false, noPlace: place.lat === null || place.lon === null }
}

export function envCardView(i: {
  grow: { name: string; grow_type: string; tent_width_cm?: number | null; tent_depth_cm?: number | null; tent_height_cm?: number | null; pot_count?: number | null }
  temperature: Reading; humidity: Reading; vpd: Reading
  targetTemp?: number | null; targetRh?: number | null
  schedule: { onAt: number | null; light: number | null }; minute: number
  plants: number; attention: AttentionItem[]; now?: Date
  phases?: string[]
  /** Item 36: where the environment is and the weather there. */
  place?: Place; weather?: Weather | null
}) {
  const now = i.now ?? new Date()
  const dims = [i.grow.tent_width_cm, i.grow.tent_depth_cm, i.grow.tent_height_cm]
  const size = dims.every(d => d != null && d > 0) ? dims.join('×') : null
  const type = TYPE[i.grow.grow_type] ?? null
  const outdoor = i.grow.grow_type === 'outdoor'
  const hasReading = i.temperature.value != null || i.humidity.value != null
  const p = dialProgress(i.schedule.onAt, i.schedule.light, i.minute)
  const light = outdoor || p.kind === 'none' || i.schedule.light == null ? null : {
    onHours: durationLabel(i.schedule.light), offHours: durationLabel(1440 - i.schedule.light), onShare: i.schedule.light / 1440,
    marker: p.kind === 'full' ? 'LUZ ACESA · 24 H' : p.kind === 'cycle' && p.lit ? `LUZ ACESA · FALTAM ${durationLabel(p.remaining).toUpperCase()}` : `LUZ APAGADA · LIGA ÀS ${formatClock(i.schedule.onAt!)}`,
  }
  // 0 is the backend's default when the pots were never set: not shown (seen as "1 PLANTA · 0 VASOS").
  const pots = i.grow.pot_count || null
  const counts = [`${i.plants} ${i.plants === 1 ? 'PLANTA' : 'PLANTAS'}`, pots != null ? `${pots} ${pots === 1 ? 'VASO' : 'VASOS'}` : null].filter(Boolean).join(' · ')
  const first = i.attention[0]
  return {
    name: i.grow.name, lamp: i.attention.length ? 'alert' : hasReading ? 'ok' : 'none',
    typeMarker: [type, size].filter(Boolean).join(' · ') || null,
    temperature: temperatureView(i.temperature, i.targetTemp, i.place ?? {}, i.weather, now),
    humidity: { value: i.humidity.value, marker: readingMarker(i.humidity, i.targetRh, RH_MARGIN, now) },
    vpd: { value: i.vpd.value, marker: i.vpd.value == null ? 'SEM LEITURA' : i.vpd.source === 'sensor' ? 'SENSOR' : 'CALCULADO' },
    light, counts, phases: i.phases ?? [],
    sentence: first ? `${first.title}${first.meta ? `: ${first.meta}` : ''}.` : null,
  }
}
