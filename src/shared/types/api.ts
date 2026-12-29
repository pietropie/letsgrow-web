// Copiado de letsgrow-mobile/types/api.ts por scripts/sync-shared.mjs. Não edite aqui.
export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
}

export interface UserResponse {
  id: string
  email: string
  username: string
  full_name: string | null
  plan: 'free' | 'jardineiro' | 'cultivador' | 'grower_pro' | 'grower' | 'pro'
  plan_expires_at: string | null
  is_active: boolean
  is_verified: boolean
  is_dev_mode: boolean
  avatar_url: string | null
  /** When the person confirmed being 18+ (backend 93431a3); null asks once. Absent on older backends. */
  age_confirmed_at?: string | null
  created_at: string
}

export interface PlanStatusResponse {
  plan: string
  effective_plan: string
  is_expired: boolean
  plan_expires_at: string | null
  // Limites
  max_plants: number
  max_grows: number
  max_pots_per_grow: number
  ai_queries_per_month: number | null   // null = ilimitado
  // Uso atual
  plants_used: number
  grows_used: number
  ai_queries_used: number
  ai_queries_reset_at: string
  /** Next quota reset (day 1 of the next month). Older backends omit it. */
  ai_queries_renews_at?: string
}

export interface EnvironmentMeasurement {
  value: number | null
  unit: string
  source: 'manual' | 'sensor' | null
  source_id: string | null
  observed_at: string | null
}

export interface GrowEnvSnapshot {
  temperature?: EnvironmentMeasurement
  humidity?: EnvironmentMeasurement
  light?: EnvironmentMeasurement
  vpd?: EnvironmentMeasurement
  temp_c: number | null
  humidity_rh: number | null
  vpd_kpa: number | null
  lux: number | null
  recorded_at: string | null
  last_event_at: string | null
  last_watering_at: string | null
}

export interface GrowSummary {
  id: string
  name: string
  grow_type: 'indoor' | 'outdoor' | 'greenhouse'
  status: 'active' | 'harvested' | 'abandoned'
  start_date: string
  photoperiod_hours?: string | null
  photoperiod_light_minutes?: number | null
  pot_count: number
  active_plant_count: number
  days_running: number
  /** When it was archived; null for active grows and for those archived before the field existed. */
  archived_at?: string | null
  /** Place of the environment (UX item 11): coordinates with 2 decimals and the readable name ("Campinas, SP"). */
  lat?: number | null
  lon?: number | null
  location_label?: string | null
  env?: GrowEnvSnapshot | null
  // Ambientes v2 (UX item 22, note ambientes-plantas-v2-contrato.md). Optional: undefined means the backend before 1bc3004.
  target_temp_c?: number | null
  target_humidity_rh?: number | null
  tent_width_cm?: number | null
  tent_depth_cm?: number | null
  tent_height_cm?: number | null
  /** "06:00:00" */
  photoperiod_on_at?: string | null
  /** Active plants per phase, { flower: 2, veg: 1 }. */
  active_phases?: Record<string, number> | null
  attention_count?: number
  next_action?: { action: string; tier: string; message: string; plant_id?: string | null; plant_name?: string | null } | null
}

export interface GrowResponse {
  id: string
  user_id: string
  name: string
  grow_type: 'indoor' | 'outdoor' | 'greenhouse'
  status: 'active' | 'harvested' | 'abandoned'
  start_date: string
  archived_at?: string | null
  pot_count?: number
  active_plant_count?: number
  days_running?: number
  end_date: string | null
  tent_width_cm: number | null
  tent_depth_cm: number | null
  tent_height_cm: number | null
  lighting_watts: number | null
  light_type: 'led_quantum_board' | 'led_cob' | 'hps_hid' | 'cmh' | 'fluorescent' | 'other' | null
  light_distance_cm: number | null
  /** Derived by the server from photoperiod_light_minutes: "18/6", "17h45/6h15", "24/0"; legacy "custom". Never sent by the app. */
  photoperiod_hours: string | null
  photoperiod_on_at?: string | null
  /** Minutes of light per day (1–1440). The off time is on_at + minutes, computed in the app. */
  photoperiod_light_minutes?: number | null
  light_leak_controlled: boolean | null
  exhaust_type: 'inline_fan' | 'axial_fan' | 'pc_fans' | 'none' | null
  exhaust_cfm?: number | null
  /** Electrical power of the exhaust, W, for the relay load warnings. */
  exhaust_watts?: number | null
  /** Power set on the exhaust controller (0–100, steps of 5): a record, never a command. The server sets the date. */
  exhaust_power_pct?: number | null
  exhaust_power_updated_at?: string | null
  exhaust_location?: 'copa' | 'base' | string | null
  carbon_filter: boolean | null
  intake_type: 'active_fan' | 'passive' | 'none' | null
  internal_circulation_fans: number | null
  negative_pressure: boolean | null
  /** `id` stable per fan (relay binding `fan:<id>`), `qty` identical fans on one plug (API-SENSORES-RELES.md §4). */
  fans?: Array<{ id?: string; qty?: number; location?: string; watts?: number; on?: boolean }> | null
  air_conditioning: boolean | null
  dehumidifier: boolean | null
  humidifier: boolean | null
  heater: boolean | null
  target_temp_c?: number | null
  target_humidity_rh?: number | null
  lat?: number | null
  lon?: number | null
  location_label?: string | null
  sun_exposure?: 'full' | 'partial' | 'shade' | string | null
  rain_protection?: 'none' | 'cover' | 'greenhouse' | string | null
  pot_type: 'fabric' | 'plastic' | 'air_pot' | 'other' | null
  substrate_type: 'mineral_soil' | 'coco' | 'organic_supersoil' | 'hydro_dwc' | 'other' | null
  has_environment_sensors: boolean
  notes: string | null
  created_at: string
  updated_at: string
  env?: GrowEnvSnapshot | null
  plants?: GrowPlantBrief[]
}

export interface GrowPlantBrief {
  id: string
  display_name?: string | null
  strain_name: string
  current_phase: string
  is_active: boolean
  germination_date: string | null
}

export type GrowUpdate = Partial<Omit<GrowResponse, 'id' | 'user_id' | 'status' | 'start_date' | 'end_date' | 'created_at' | 'updated_at'>>

/** Day of the cycle and estimates (UX item 35), calculated by the backend. Optional until its deploy. */
export interface PlantCycleFields {
  /** Day since germination, the first is day 1; null without a germination date. */
  cycle_day?: number | null
  /** ESTIMATED length of the cycle; null without a basis or once cycle_day is past it. */
  cycle_total_days?: number | null
  cycle_past_estimate?: boolean
  /** The likely phase by age, only while current_phase is "unknown": never the registered phase. */
  phase_estimate?: 'germination' | 'seedling' | 'veg' | 'flower' | null
  /** Germination + estimated length - 1; null without an estimate or once it is past. */
  harvest_estimate_date?: string | null
  /** The phase Bobby asks to confirm; null when there is no open question, undefined on an older backend. */
  phase_proposal?: PhaseProposal | null
  /** The newest estimate change; null when there is none, undefined on an older backend. */
  last_bobby_change?: BobbyChange | null
}

export interface PhaseProposal {
  id: string; from_phase: string; to_phase: 'germination' | 'seedling' | 'veg' | 'flower'
  title: string; reason: string
  /** Dates without time, in Brasília. `min_date` is the germination, null when it is not registered. */
  suggested_date: string; min_date: string | null
  /** `question` (outdoors): the title is the question and the reason the line below. */
  style: 'statement' | 'question'
}
/** An estimate Bobby changed by itself, or recalculated after the person edited the plant. */
export interface BobbyChange {
  id: string; plant_id?: string | null; grow_id?: string | null
  field: 'cycle_total_days' | 'target_phase'
  old_value: unknown; new_value: unknown; old_label: string; new_label: string
  /** `person`: recalculated because the person edited a fact of the plant. */
  origin: 'bobby' | 'person'
  rule: string; reason: string; created_at: string; undone_at: string | null; can_undo: boolean
}
/** GET /grows/{id}/ideal-ranges. `phase_mix` is absent on an older backend. */
export interface PhaseMixItem { phase: string; count: number; estimated: number; plants: { id: string; name: string }[] }
export interface IdealRangesResponse {
  grow_id: string; phase: string | null; phase_basis?: string; phase_mix?: PhaseMixItem[]
  ranges: { metric: string; source: 'custom' | 'phase' | null }[]
}

export interface PlantResponse extends PlantCycleFields {
  id: string
  user_id: string
  display_name?: string | null
  strain_name: string
  strain_type: 'photo' | 'auto' | 'unknown'
  genetics: 'indica' | 'sativa' | 'hybrid' | null
  seed_type: 'feminized' | 'regular' | 'unknown'
  current_phase: string
  is_active: boolean
  grow_id: string
  grow_label: string | null       // legado; preferir grow_id
  pot_label: string | null        // ex: "Vaso 1"
  pot_volume_liters: number | null
  substrate: string | null
  germination_date: string | null
  flip_date: string | null
  harvest_date: string | null
  expected_harvest_days: number | null
  created_at: string
  updated_at: string
}

export interface PotResponse {
  id: string
  grow_id: string
  label: string
  volume_liters: number
  substrate: string | null
  position: number
  plant?: PlantResponse | null
}

export interface EventResponse {
  id: string
  plant_id: string
  event_type: string
  event_date: string
  ppm: number | null
  ph_in: number | null
  ph_out: number | null
  water_volume_ml: number | null
  temperature_c: number | null
  humidity_rh: number | null
  weight_g: number | null
  severity: 'leve' | 'moderado' | 'grave' | null
  is_flush: boolean | null
  notes: string | null
  photo_keys: string[] | null
  created_at: string
}

export interface BobTipResponse {
  scenario: string
  tip: string
  priority: 'info' | 'warning' | 'urgent'
  icon: string
}

export interface EventAnalysisResponse {
  event_id: string
  status: 'saudavel' | 'atencao' | 'critico'
  resumo: string
  problemas: string[]
  recomendacoes: string[]
  observacao_foto: string | null
  photos_analyzed: number
}

export interface SensorReadingResponse {
  id: string
  device_id: string
  recorded_at: string
  temp_air: number | null
  humidity_air: number | null
  co2_ppm: number | null
  soil_moisture_pct: number | null
  ph_solution: number | null
  ec_ms_cm: number | null
  vpd_kpa: number | null
  lux: number | null
  temp_root: number | null
  light_leak: boolean | null
}

export type DeviceModuleType = 'hub' | 'satellite' | 'standalone'

export interface DeviceResponse {
  id: string
  grow_id: string | null
  pot_id: string | null
  plant_id: string | null
  name: string
  esp32_mac: string
  module_type: DeviceModuleType
  hub_mac: string | null
  is_paired: boolean
  is_online: boolean
  last_seen_at: string | null
  sensors_config: Record<string, unknown>
}

export interface PairDevicePayload {
  plant_id: string
  name: string
}

/** POST /iot/hubs/claim-codes: 8 chars, 15 min, single use (Hub BLE onboarding). */
export interface HubClaimCodeResponse {
  code: string
  expires_at: string
}

/** POST /iot/devices/{hub_id}/pairing: the Hub's satellite pairing window was opened (pair_open). */
export interface HubPairingResponse {
  hub_id: string
  ttl_s: number
  expires_at: string
}

// ─── Strains (banco de dados de strains conhecidas) ──────────────────────────

/** Resultado resumido de busca de strain (autocomplete). */
export interface StrainSearchResult {
  id: string
  name: string
  slug: string | null
  strain_type: 'photo' | 'auto' | null
  genetics: 'indica' | 'sativa' | 'hybrid' | null
  /** Signed URL, a new one in every response (see stableStrains), or null without a photo. */
  image_url: string | null
}

/** Detalhe completo de uma strain — usado no card de informações da planta. */
export interface StrainResponse {
  id: string
  name: string
  slug: string
  aliases: string[] | null
  strain_type: 'photo' | 'auto' | null
  genetics: 'indica' | 'sativa' | 'hybrid' | null
  breeder: string | null
  // Free text in the strain bank ("17–20%").
  thc_pct: string | null
  cbd_pct: string | null
  dominant_terpene: string | null
  flowering_days: number | null
  height_cm: string | null
  summary: string | null
  source_file: string | null
}

// ─── Plant Summary (resumo de sensores/eventos por planta) ───────────────────

/**
 * Resumo agregado de leituras recentes de uma planta — inclui dados
 * compartilhados entre plantas do mesmo grow_label (calculado no backend).
 */
export interface PlantSummary extends PlantCycleFields {
  plant_id: string
  temperature?: EnvironmentMeasurement | null
  humidity?: EnvironmentMeasurement | null
  last_temperature_c: number | null
  last_temperature_at: string | null   // ISO datetime
  last_humidity_rh: number | null
  last_humidity_at: string | null
  last_ppm: number | null
  last_watering_at: string | null      // ISO datetime
  last_watering_has_fert: boolean
  // Imagem de capa da strain — usada como background do PlantCard
  strain_image_url: string | null
  /** Most recent event_date of the plant (UX item 9, U5); absent while the backend does not send it. */
  last_event_at?: string | null
  // Início v3 (UX item 20, note inicio-v3-contrato.md). Optional until the backend deploy; undefined means the old backend.
  latest_photo_url?: string | null
  latest_photo_at?: string | null
  latest_photo_event_id?: string | null
  /** The latest photo, else the strain image, else null: the card image (user decision 6). */
  cover_image_url?: string | null
  /** Day of the current phase, day 1 first (Brasília), the same rule as lib/phaseDay.ts. */
  phase_day?: number | null
  /** The plant's most serious open item (critical > anomaly > attention); null when nothing is open. */
  next_action?: { action: string; tier: string; message: string; evidence?: unknown[] } | null
  last_event?: { id: string; event_type: string; label: string; event_date: string } | null
  // Plantas v2 (UX item 22): archived and harvested lines. The cycle fields are null without a germination date.
  event_count?: number
  cycle_start?: string | null
  cycle_end?: string | null
  cycle_days?: number | null
}

// ─── Bob Alerts ─────────────────────────────────────────────────────────────

/**
 * Alerta gerado pelo Bob 2.0 para uma planta específica.
 * tier 'critical' = ação imediata necessária (rega atrasada, colheita vencida, etc.)
 */
export interface BobAlert {
  alert_id: string
  plant_id: string
  plant_name: string
  message: string
  tier: 'critical' | 'warning' | 'info'
}

export interface BobAlertsResponse {
  alerts: BobAlert[]
}

/** Payload enviado ao backend para registrar o push token do dispositivo. */
export interface PushTokenPayload {
  token: string
  platform: 'ios' | 'android'
}

// ─── Conversations ────────────────────────────────────────────────────────────

export interface ConversationSummary {
  id: string
  title: string | null
  grow_id: string | null
  plant_id: string | null
  created_at: string
  updated_at: string
  message_count: number
}

export interface ChatMessage {
  /** Present on messages saved since the backend of 2026-10 (feedback and regenerate use it). */
  id?: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  /** Assistant: what went into the prompt (kind, id, title, date, scope, plant_id, grow_id). */
  sources?: { kind: string; id: string; title: string; date: string | null; scope: string; plant_id?: string | null; grow_id?: string | null }[]
  /** User: photos sent by upload (bucket events). */
  photo_keys?: string[]
  /** User: the state of each attachment (30-day retention, "Guardar no calendário"); absent before that backend. */
  attachments?: import('../../lib/chat-attachments').ChatAttachment[]
  /** User: keys of attachments that expired (they leave `photo_keys`). */
  expired_photo_keys?: string[]
  /** Assistant: the person's current rating (GET /ai/conversations/{id}), or null when not rated. */
  feedback?: { rating: 'up' | 'down' | null; reason: string | null } | null
}

/** GET /plants/daily-brief: the Bobby summary of the day (cached 24 h by the server; it does not use the plan's queries). */
export interface DailyBriefResponse {
  title: string
  body: string
  urgent_count?: number
  severity?: 'ok' | 'attention' | 'urgent' | string
  plant_id?: string | null
  plant_name?: string | null
  cta_prompt?: string
  generated_at?: string
  reason_tags?: string[]
  /**
   * Início v3 Bobby suggestions (UX item 20, decision 5): at most 3, from rules (no LLM, no conversation spent). [] when
   * there is no context: the block of suggestions is hidden. Absent on the backend before the deploy.
   */
  suggestions?: { label: string; prompt?: string | null; plant_id?: string | null; grow_id?: string | null;
    basis?: { kind: 'attention' | 'phase' | 'reading' | string; text: string; tier?: string | null; evidence?: unknown[] } | null }[]
}
