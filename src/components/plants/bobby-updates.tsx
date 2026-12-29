"use client";

import { useState } from "react";
import { CardFooter, CardTitle, LgButton, LgCard, Tag, TextAction } from "@/components/lg";
import { LgField } from "@/components/plants/plant-fields";
import { FormError } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { changeTitle, proposalDateError, proposalForm, undoneText } from "@/lib/bobby-updates";
import type { BobbyChange, PhaseProposal } from "@/shared/types/api";
import { useInvalidateDiary } from "@/lib/hooks";
import { ddmm } from "@/lib/local-date";
import { routes } from "@/lib/routes";
import { phases } from "@/shared/constants/theme";
import { daysSinceDate, shortDayMonth } from "@/shared/lib/dates";
import { getErrorMessage } from "@/shared/lib/errors";

const status = (e: unknown) => (e instanceof ApiError ? e.response.status : null);
/** 409 (respondida, trocada ou desfeita em outro lugar) e 404: o que está na tela já não vale. */
const stale = (e: unknown) => status(e) === 409 || status(e) === 404;

/**
 * Pedido de fase (UX item 35; web 2529:1978, estados 2529:1495): a fase só muda com "Confirmar". `onAnswer` recebe a frase
 * que fica na ficha depois que o cartão sai.
 */
export function PhaseRequestCard({ plantId, proposal, plant, growType, since, onAnswer }: {
  plantId: string; proposal: PhaseProposal; plant: { strain_type?: string | null; current_phase: string }; growType: string | null | undefined;
  since: string | null; onAnswer: (text: string) => void;
}) {
  const form = proposalForm(proposal, plant, growType);
  const [date, setDate] = useState(form.initial);
  const [busy, setBusy] = useState<"confirm" | "dismiss" | null>(null);
  const [error, setError] = useState("");
  const invalidate = useInvalidateDiary();
  const label = (p: string) => phases[p]?.label ?? p;
  const registered = plant.current_phase && plant.current_phase !== "unknown"
    ? `Fase registrada hoje: ${label(plant.current_phase)}${since ? `, desde ${ddmm(since)}` : ""}.` : "Nenhuma fase registrada ainda.";

  async function answer(kind: "confirm" | "dismiss") {
    if (busy) return;
    const invalid = kind === "confirm" ? proposalDateError(date, form.min, form.max) : null;
    setError(invalid ?? "");
    if (invalid) return;
    setBusy(kind);
    const path = `/plants/${plantId}/phase-proposal/${proposal.id}/${kind}`;
    try {
      if (kind === "confirm") {
        await api(path, { method: "POST", body: { date } });
        await invalidate([plantId]);
        onAnswer(`Fase registrada no diário: ${label(proposal.to_phase)}, em ${ddmm(date)}.`);
      } else {
        const r = await api<{ snoozed_until?: string | null } | null>(path, { method: "POST" });
        await invalidate([plantId]);
        onAnswer(r?.snoozed_until ? `Nada mudou. O Bobby pergunta de novo a partir de ${ddmm(r.snoozed_until)}.` : "Nada mudou. O Bobby não pergunta mais sobre esta fase.");
      }
    } catch (e) {
      if (stale(e)) { await invalidate([plantId]); onAnswer("Esta pergunta já não vale. A página foi atualizada com os dados de agora."); }
      else setError(status(e) === 422 ? (form.min ? "Escolha uma data entre a germinação e hoje." : "Escolha uma data até hoje.") : getErrorMessage(e, "Não foi possível salvar. Tente de novo."));
    } finally { setBusy(null); }
  }

  return (
    <LgCard tone="bobby" label="Confirmar fase" className="!h-auto">
      <CardTitle right={<Tag>Estimativa do Bobby</Tag>}>Confirmar fase</CardTitle>
      <div className="flex flex-col gap-2">
        <p className="type-strong text-text-primary">{proposal.title}</p>
        <p className="type-text text-text">{proposal.reason}</p>
      </div>
      <LgField label={form.label} type="date" value={date} min={form.min} max={form.max} onChange={e => { setDate(e.target.value); setError(""); }} hint={registered} />
      <FormError message={error} />
      <CardFooter>
        <LgButton kind="secondary" label={busy === "dismiss" ? "Salvando…" : "Ainda não"} disabled={!!busy} onClick={() => void answer("dismiss")} />
        <LgButton label={busy === "confirm" ? "Salvando…" : "Confirmar"} disabled={!!busy} onClick={() => void answer("confirm")} />
      </CardFooter>
    </LgCard>
  );
}

/** "Desfazer" (só com `can_undo`): o servidor volta ao valor anterior e a mesma mudança não se repete com o mesmo dado. */
export function UndoChange({ plantId, change, onStale }: { plantId: string; change: BobbyChange; onStale: (text: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const invalidate = useInvalidateDiary();
  async function undo() {
    if (busy) return;
    setBusy(true); setError(""); onStale("");
    try { await api(`/bobby-changes/${change.id}/undo`, { method: "POST" }); await invalidate([plantId]); }
    catch (e) {
      if (stale(e)) { await invalidate([plantId]); onStale("Esta mudança já não pode ser desfeita. A página foi atualizada com os dados de agora."); }
      else setError(getErrorMessage(e, "Não foi possível desfazer. Tente de novo."));
    } finally { setBusy(false); }
  }
  return (
    <span className="flex flex-col items-start gap-2">
      <TextAction onClick={() => void undo()} disabled={busy} label={`Desfazer: ${changeTitle(change)}`}>{busy ? "Desfazendo…" : "Desfazer"}</TextAction>
      <FormError message={error} />
    </span>
  );
}

const when = (iso: string) => { const days = daysSinceDate(iso); return days === 0 ? "hoje" : days === 1 ? "ontem" : shortDayMonth(iso); };

/** O ajuste dentro do cartão Fase (2529:2295; desfeito em 2529:1495): verde-claro valendo, cinza desfeito. */
export function EstimateChange({ plantId, change, onStale }: { plantId: string; change: BobbyChange; onStale: (text: string) => void }) {
  const history = <TextAction href={routes.plantChanges(plantId)}>Ver mudanças</TextAction>;
  if (change.undone_at) return (
    <div className="flex flex-col gap-2 rounded-[10px] bg-bg p-3">
      <p className="type-label text-text-secondary">Ajuste desfeito · {when(change.undone_at)}</p>
      <p className="type-strong text-text-primary">{undoneText(change)}</p>
      {history}
    </div>
  );
  return (
    <div className="flex flex-col gap-2 rounded-[10px] bg-surface-bobby p-3">
      <p className="type-label text-text-secondary">Ajuste do Bobby · {when(change.created_at)}</p>
      <p className="type-strong text-text-primary">{changeTitle(change)}</p>
      <p className="type-text text-text">{change.reason}</p>
      <div className={`flex items-start gap-4 ${change.can_undo ? "justify-between" : "justify-end"}`}>
        {change.can_undo && <UndoChange plantId={plantId} change={change} onStale={onStale} />}
        {history}
      </div>
    </div>
  );
}
