/**
 * Créditos por consumo (UX item 33; Figma 2518:16, web 2518:308/362/403/486; contrato creditos-consumo-contrato.md).
 * Só texto e números da API: nada de modelo, fornecedor, tokens ou dólar. Com `credits_enabled` desligado as telas
 * continuam como antes; estas funções só são usadas quando o saldo vem com `enabled`.
 * Puro, sem imports: os testes do Node cobrem (tests/credits.test.cjs).
 */

export type Pricing = "fixed" | "usage";
export type TaskKey = "chat_message" | "photo_analysis";
export type TaskEstimate = { task: TaskKey; label: string; charged: boolean; estimate: number; max: number; sufficient: boolean };
export type CreditEstimates = { enabled: boolean; pricing: Pricing; available: number; tasks: TaskEstimate[] };
export type LedgerItem = {
  id: string; type: "task" | "grant_plan" | "purchase" | "expire" | "adjust"; title: string; amount: number;
  status: "reserved" | "captured" | "released" | null; cost: number | null; task_key: string | null; task_ref: string | null;
  failure_reason: string | null; occurred_at: string; reserved?: number | null; pricing?: Pricing | null;
};

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** 1500 → "1 500" (o espaço fino do Figma, sem ponto). */
export const groupDigits = (n: number) => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
/** "10 créditos", "1 crédito". */
export const creditsWord = (n: number) => `${groupDigits(n)} ${n === 1 ? "crédito" : "créditos"}`;

/** A estimativa de uma tarefa, só se ela cobra agora. */
export function taskEstimate(e: CreditEstimates | null | undefined, task: TaskKey): TaskEstimate | null {
  if (!e?.enabled) return null;
  const t = e.tasks.find(x => x.task === task);
  return t && t.charged && t.estimate > 0 ? t : null;
}
/** O custo antes de enviar: "≈ 10 créditos" no uso real, "10 créditos" no custo fixo. */
export function costHint(t: TaskEstimate | null, pricing: Pricing | undefined): string | null {
  if (!t) return null;
  return `${pricing === "fixed" ? "" : "≈ "}${creditsWord(t.estimate)}`;
}
/** Quantas perguntas o saldo paga, pela estimativa da mensagem ao Bobby. */
export const questions = (available: number, t: TaskEstimate | null) => (t ? Math.floor(Math.max(0, available) / t.estimate) : null);

/** "1º de janeiro" a partir de um ISO (lê só a data, para o fuso não voltar um dia). */
export function renewDay(iso: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  if (!m) return null;
  const day = Number(m[3]);
  return `${day === 1 ? "1º" : day} de ${MONTHS[Number(m[2]) - 1]}`;
}
/** O mês do extrato ("DEZEMBRO"). */
export const monthName = (iso: string) => { const m = /^\d{4}-(\d{2})/.exec(iso); return m ? MONTHS[Number(m[1]) - 1] : ""; };

/**
 * Cartão do Bobby no Início (CR·W1): o saldo, quantas perguntas paga e o selo de saldo baixo. Baixo quando o backend
 * avisa (`near` do GET /usage) ou quando o saldo não paga 5 perguntas.
 */
export function homeBobby(available: number, t: TaskEstimate | null, renews: string | null | undefined, near: boolean) {
  const q = questions(available, t);
  const low = near || (q != null && q < 5);
  const day = renewDay(renews);
  return {
    low,
    tag: low ? "Saldo baixo" : "Saldo agora",
    lowTag: low && q != null ? `Saldo baixo · ≈ ${q} ${q === 1 ? "pergunta" : "perguntas"}` : null,
    text: low
      ? `${day ? `Renova em ${day}. ` : ""}Se precisar antes, dá para comprar um pacote.`
      : [q != null ? `≈ ${groupDigits(q)} ${q === 1 ? "pergunta" : "perguntas"}.` : null, day ? `Renova em ${day}.` : null].filter(Boolean).join(" "),
  };
}

/** "17 dez · 14:32" no horário local. */
function when(iso: string, withTime: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const day = d.getDate() === 1 ? "1º" : String(d.getDate());
  const base = `${day} ${SHORT[d.getMonth()]}`;
  return withTime ? `${base} · ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : base;
}

/** Uma linha do extrato (CR·W3): título, o detalhe com a reserva e a devolução, e o valor com sinal. */
export function ledgerRow(item: LedgerItem): { title: string; meta: string; amount: string; positive: boolean } {
  const task = item.type === "task";
  const charged = task ? (item.cost ?? Math.abs(item.amount)) : item.amount;
  const parts = [when(item.occurred_at, task)];
  if (task && item.status === "reserved") parts.push("em andamento");
  else if (task && item.status === "released") parts.push("não cobrado");
  else if (task && item.reserved != null && item.reserved > charged) parts.push(`reservado ${item.reserved}, devolvido ${item.reserved - charged}`);
  if (item.type === "purchase") parts.push("compra");
  if (item.type === "grant_plan") parts.push("créditos do mês");
  if (item.type === "expire") parts.push("venceram");
  const value = task ? -charged : item.amount;
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return { title: item.title, meta: parts.filter(Boolean).join(" · "), amount: `${sign}${groupDigits(Math.abs(value))}`, positive: value > 0 };
}

/** O detalhe de uma resposta cobrada: "reservado 40, cobrado 10, devolvido 30". Sem a reserva do extrato, só o cobrado. */
export function chargeDetail(charged: number, reserved: number | null | undefined): string {
  if (!reserved || reserved <= charged) return `Cobrado ${creditsWord(charged)}.`;
  return `Reservado ${reserved}, cobrado ${charged}, devolvido ${reserved - charged}.`;
}
/**
 * A reserva real de uma resposta, pelo extrato (o teto da estimativa não serve: com saldo baixo a reserva é menor).
 * Casa a tarefa da mensagem ou da conversa com o mesmo valor, a mais próxima no tempo; null se não achar.
 */
export function reservedFor(items: LedgerItem[] | undefined, refs: (string | null | undefined)[], charged: number, at: string): number | null {
  const t = new Date(at).getTime();
  const gap = (i: LedgerItem) => Math.abs(new Date(i.occurred_at).getTime() - t);
  const hit = (items ?? []).filter(i => i.type === "task" && i.status === "captured" && i.cost === charged && !!i.task_ref && refs.includes(i.task_ref))
    .sort((a, b) => gap(a) - gap(b))[0];
  return hit?.reserved ?? null;
}

/** O 402 de saldo insuficiente, com o corpo direto ou dentro de `detail` (FastAPI). */
export function insufficient(data: unknown): { cost: number; available: number } | null {
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const body = (d.detail && typeof d.detail === "object" ? d.detail : d) as Record<string, unknown>;
  if (body.code !== "insufficient_credits") return null;
  return { cost: Number(body.cost) || 0, available: Number(body.available) || 0 };
}

/** Planos e pacotes (CR·W4): "≈ 150 perguntas por mês". */
export function perMonth(credits: number | null | undefined, t: TaskEstimate | null): string | null {
  if (credits == null || !t) return null;
  const q = Math.floor(credits / t.estimate);
  return `≈ ${groupDigits(q)} ${q === 1 ? "pergunta" : "perguntas"} por mês`;
}
export function packLine(credits: number, t: TaskEstimate | null, validityDays: number | null): string {
  const q = t ? `≈ ${groupDigits(Math.floor(credits / t.estimate))} perguntas` : null;
  const months = validityDays ? Math.round(validityDays / 30.4) : null;
  return [q, months ? `vale por ${months} ${months === 1 ? "mês" : "meses"}` : null].filter(Boolean).join(" · ");
}
