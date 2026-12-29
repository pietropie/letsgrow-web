/**
 * Onboarding animado (UX item 31; Figma página 2511:51146, web OB·W 01–11, seção 2512:1072). Lib pura, testada em
 * tests/onboarding.test.cjs. O mesmo roteiro do app: 11 etapas, a fala do Bobby em karaokê e as respostas guardadas
 * no navegador até a conta existir. O ambiente e a planta só são criados depois do e-mail confirmado (no app, já logado).
 * Contrato com o backend (onboarding-contrato.md): PATCH /users/me com grow_experience, grow_goal e hub_interest.
 */

export type Experience = "iniciante" | "algum" | "experiente";
export type Goal = "aprender_basico" | "registrar_cultivo" | "controlar_ambiente";
export type HubInterest = "tenho" | "quero_conhecer" | "agora_nao";
export type GrowType = "indoor" | "outdoor" | "greenhouse";
export type StrainType = "auto" | "photo" | "unknown";

export type Answers = {
  adult?: boolean;
  name?: string;
  experience?: Experience;
  growType?: GrowType;
  strainType?: StrainType;
  /** "AAAA-MM-DD"; null = "não sei a data". */
  startDate?: string | null;
  hub?: HubInterest;
  goal?: Goal;
};

export type StepKey = "intro" | "age" | "name" | "hello" | "experience" | "where" | "plant" | "estimate" | "hub" | "goal" | "summary";
export const STEPS: StepKey[] = ["intro", "age", "name", "hello", "experience", "where", "plant", "estimate", "hub", "goal", "summary"];

/** A pose do Bobby em cada etapa (as que já existem no Figma). */
export type Pose = "feliz" | "calmo" | "lendo" | "curioso" | "rega";
export const POSE: Record<StepKey, Pose> = {
  intro: "feliz", age: "calmo", name: "lendo", hello: "feliz", experience: "curioso", where: "curioso",
  plant: "rega", estimate: "lendo", hub: "curioso", goal: "calmo", summary: "feliz",
};

/** A fala de cada etapa: a primeira parte em destaque e a segunda mais clara, como no Figma. */
export function speech(step: StepKey, a: Answers): [string, string] {
  const name = a.name?.trim();
  switch (step) {
    case "intro": return ["Oi! Eu sou o Bobby.", "Em dois minutos a gente monta o seu painel."];
    case "age": return ["Antes de tudo, uma regra.", ""];
    case "name": return ["Como eu posso te chamar?", ""];
    case "hello": return [name ? `Que bom te conhecer, ${name}!` : "Que bom te conhecer!", ""];
    case "experience": return ["É o seu primeiro cultivo", "ou você já cultiva?"];
    case "where": return ["Seu cultivo é indoor", "ou ao ar livre?"];
    case "plant": return ["Agora me conta da sua planta.", ""];
    case "estimate": return ["Pelas suas respostas, ela está aqui.", "Calma, tem tempo."];
    case "hub": return ["Você usa um Hub", "para medir o ambiente?"];
    case "goal": return ["E o que você mais quer agora?", ""];
    case "summary": return [name ? `Pronto, ${name}.` : "Pronto.", "Seu painel está montado."];
  }
}

/** Palavras da fala, para o karaokê (a pontuação fica grudada na palavra). */
export function words(parts: [string, string]): { text: string; strong: boolean }[] {
  return parts.flatMap((p, i) => p.split(/\s+/).filter(Boolean).map(text => ({ text, strong: i === 0 })));
}

/** A etapa do cartão calculado só aparece com o tipo e a data; senão o roteiro pula para o Hub. */
export function hasEstimate(a: Answers): boolean {
  return (a.strainType === "auto" || a.strainType === "photo") && !!a.startDate;
}
export function nextStep(step: StepKey, a: Answers): StepKey | null {
  const i = STEPS.indexOf(step);
  let next = STEPS[i + 1] ?? null;
  if (next === "estimate" && !hasEstimate(a)) next = "hub";
  return next;
}
export function prevStep(step: StepKey, a: Answers): StepKey | null {
  const i = STEPS.indexOf(step);
  let prev = i > 0 ? STEPS[i - 1] : null;
  if (prev === "estimate" && !hasEstimate(a)) prev = "plant";
  return prev;
}
/** A etapa pode seguir? (18+ obrigatório, o nome e as escolhas; tipo e data da planta são opcionais.) */
export function canContinue(step: StepKey, a: Answers): boolean {
  switch (step) {
    case "age": return a.adult === true;
    case "name": return !!a.name?.trim();
    case "experience": return !!a.experience;
    case "where": return !!a.growType;
    case "hub": return !!a.hub;
    case "goal": return !!a.goal;
    default: return true;
  }
}

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** Ciclo médio até a colheita, contado do início: automática 90 dias, fotoperiódica 126. É uma ESTIMATIVA; os mesmos números do
 * backend (services/plant_cycle.py), para a ficha da planta não contradizer o onboarding. */
const CYCLE_DAYS: Record<"auto" | "photo", number> = { auto: 90, photo: 126 };

/** OB·W 08: "Semana 5 · colheita prevista: março". Só com tipo e data; null caso contrário ou com data no futuro. */
export function estimate(a: Answers, today: Date): { week: number; harvestMonth: string } | null {
  if (!hasEstimate(a)) return null;
  const [y, m, d] = a.startDate!.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((t0.getTime() - start.getTime()) / 86400000);
  if (!Number.isFinite(days) || days < 0) return null;
  const harvest = new Date(start.getTime() + CYCLE_DAYS[a.strainType as "auto" | "photo"] * 86400000);
  return { week: Math.floor(days / 7) + 1, harvestMonth: MONTHS[harvest.getMonth()] };
}

export const GROW_TYPE_LABEL: Record<GrowType, string> = { indoor: "Indoor", outdoor: "Outdoor", greenhouse: "Estufa" };
const STRAIN_LABEL: Record<StrainType, string> = { auto: "Automática", photo: "Fotoperiódica", unknown: "Tipo não informado" };
const HUB_LABEL: Record<HubInterest, string> = { tenho: "Já tenho · você adiciona depois de entrar", quero_conhecer: "Quero conhecer · mostramos no painel", agora_nao: "Agora não · dá para adicionar depois" };

/** O ambiente que nasce da resposta "onde fica": "Meu indoor", "Meu outdoor", "Minha estufa". */
export function growName(t: GrowType): string {
  return t === "greenhouse" ? "Minha estufa" : `Meu ${t}`;
}

/** O resumo (OB·W 11): ambiente, planta, Hub e o plano de 3 passos ordenado pelo objetivo. */
export function summary(a: Answers, today: Date) {
  const est = estimate(a, today);
  const growType = a.growType ?? "indoor";
  const plan: string[] =
    a.goal === "aprender_basico" ? ["Conhecer o diário e o Bobby", "Registrar a primeira nota com foto", "Marcar a fase atual da planta"]
    : a.goal === "controlar_ambiente" ? [a.hub === "tenho" ? "Adicionar o seu Hub ao ambiente" : "Registrar a primeira leitura do ambiente", "Registrar a primeira nota com foto", "Marcar a fase atual da planta"]
    : ["Registrar a primeira nota com foto", "Marcar a fase atual da planta", "Conhecer o diário e o Bobby"];
  return {
    grow: `${growName(growType)} · ${GROW_TYPE_LABEL[growType].toLowerCase()}`,
    plant: [STRAIN_LABEL[a.strainType ?? "unknown"], est ? `semana ${est.week}` : a.startDate ? null : "data não informada"].filter(Boolean).join(" · "),
    hub: a.hub ? HUB_LABEL[a.hub] : "Não informado",
    plan,
  };
}

// ── Navegador ────────────────────────────────────────────────────────────────────────────────────────────────────

export const STORAGE_KEY = "letsgrow-onboarding";
export type Stored = { v: 1; answers: Answers; step: StepKey; done: boolean; applied: boolean; synced: boolean };

const ENUMS = {
  experience: ["iniciante", "algum", "experiente"], goal: ["aprender_basico", "registrar_cultivo", "controlar_ambiente"],
  hub: ["tenho", "quero_conhecer", "agora_nao"], growType: ["indoor", "outdoor", "greenhouse"], strainType: ["auto", "photo", "unknown"],
} as const;

/** Lê o que ficou guardado; descarta campos fora do combinado (o navegador é editável). */
export function parseStored(raw: string | null): Stored | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<Stored> & { answers?: Record<string, unknown> };
    if (o?.v !== 1 || typeof o.answers !== "object" || !o.answers) return null;
    const src = o.answers, a: Answers = {};
    if (typeof src.adult === "boolean") a.adult = src.adult;
    if (typeof src.name === "string") a.name = src.name.slice(0, 40);
    for (const k of ["experience", "goal", "hub", "growType", "strainType"] as const) {
      const v = src[k];
      if (typeof v === "string" && (ENUMS[k] as readonly string[]).includes(v)) (a as Record<string, unknown>)[k] = v;
    }
    if (src.startDate === null || (typeof src.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(src.startDate))) a.startDate = src.startDate as string | null;
    const step = STEPS.includes(o.step as StepKey) ? o.step as StepKey : "intro";
    return { v: 1, answers: a, step, done: o.done === true, applied: o.applied === true, synced: o.synced === true };
  } catch { return null; }
}

/** O corpo do PATCH /users/me: só o que foi respondido. */
export function onboardingBody(a: Answers): { grow_experience?: Experience; grow_goal?: Goal; hub_interest?: HubInterest } {
  return { ...(a.experience && { grow_experience: a.experience }), ...(a.goal && { grow_goal: a.goal }), ...(a.hub && { hub_interest: a.hub }) };
}

/**
 * A resposta do PATCH /users/me gravou? Até o deploy do backend, a rota ignora os campos sem erro; então só conta como
 * gravado quando cada campo enviado volta igual na resposta.
 */
export function onboardingSaved(sent: Record<string, string>, response: unknown): boolean {
  if (!response || typeof response !== "object") return false;
  const r = response as Record<string, unknown>;
  return Object.entries(sent).every(([k, v]) => r[k] === v);
}

/** Repassa ?plano=&periodo= vindos da landing para Criar conta e Entrar. */
export function withPlan(path: string, params: { plano?: string | null; periodo?: string | null }): string {
  const plano = params.plano && /^[a-z_]{1,32}$/.test(params.plano) ? params.plano : null;
  if (!plano) return path;
  const q = new URLSearchParams({ plano, periodo: params.periodo === "yearly" ? "yearly" : "monthly" });
  return `${path}?${q}`;
}
