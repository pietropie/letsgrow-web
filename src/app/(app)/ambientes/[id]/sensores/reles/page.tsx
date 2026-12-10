"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { CardFooter, CardTitle as StdTitle, LgButton, LgCard, PageHeading, Tag, TitleAction } from "@/components/lg";
import { RelayControl } from "@/components/relays/relay-ui";
import { SUBJECT, scheduleFacts, useGrowRelays } from "@/components/relays/grow-relays";
import { SidePanel } from "@/components/side-panel";
import { BackLink, Button, ConfirmDialog, FormError, Spinner } from "@/components/ui";
import { useGrow, useMinuteOfDay } from "@/lib/hooks";
import { useSaveRelay } from "@/lib/relay-client";
import { KIND_ICON, KIND_LABEL, KIND_SHORT, MODE_LABEL, POSITIONS, inUse, relaySaveErrorText, shownMode, warningText, type EquipOption, type RelayState } from "@/lib/relays";
import { routes } from "@/lib/routes";
import { ApiError } from "@/lib/api";

/**
 * Relés do Hub (Figma 28 · W12p, SN8–SN10): as 4 saídas, o equipamento ligado em cada uma, a chave com o estado que o Hub
 * confirmou e a troca de equipamento. Só aparecem a luz, o exaustor e os ventiladores cadastrados neste ambiente.
 */
export default function HubRelaysPage() {
  const { id } = useParams<{ id: string }>();
  const growQuery = useGrow(id);
  const grow = growQuery.data;
  const minute = useMinuteOfDay();
  const g = useGrowRelays(grow);
  const save = useSaveRelay(g.hub?.id ?? null);
  const [assigning, setAssigning] = useState<number | null>(null);
  const [error, setError] = useState("");
  const facts = scheduleFacts(grow, minute);

  const back = <BackLink fallback={routes.growSensors(id) ?? routes.grows()} />;
  if (growQuery.isPending || g.devices.isPending || (g.hub && g.relays.isPending)) return <div className="flex flex-col gap-4">{back}<Spinner /></div>;
  if (!grow) return <div className="flex flex-col gap-4">{back}<Button secondary label="Não foi possível carregar o ambiente. Tentar novamente" onClick={() => void growQuery.refetch()} /></div>;
  if (!g.hub) return (
    <div className="flex max-w-[600px] flex-col gap-4">{back}
      <PageHeading>Relés do Hub</PageHeading>
      <p className="type-text text-text">Os relés ficam no Hub. Adicione o Hub neste ambiente para ligar e desligar a luz, o exaustor e os ventiladores pelo app.</p>
      <div className="flex"><LgButton label="Adicionar Hub" href={routes.growAddHub(id)} /></div>
    </div>
  );
  if (!g.relays.available) return (
    <div className="flex max-w-[600px] flex-col gap-4">{back}
      <PageHeading>Relés do Hub</PageHeading>
      <p className="type-text text-text">{g.relays.isError ? "O controle dos relés pelo app ainda não está disponível no servidor." : "Não foi possível carregar os relés."}</p>
      {!g.relays.isError && <Button secondary label="Tentar novamente" onClick={() => void g.relays.refetch()} />}
    </div>
  );

  const byN = new Map(g.list.map(r => [r.n, r]));
  const online = g.online;
  const used = inUse(g.list);
  const titleOf = (r: RelayState) => r.equip_name || g.options.find(o => o.kind === r.equip_kind && o.key === r.equip_key)?.title || KIND_LABEL[r.equip_kind!];
  const warnings = (g.relays.data?.warnings ?? []).map(w => ({ ...w, text: warningText(w.code) })).filter(w => w.text);

  // W37 (item 30 · lote 3): grade de 2 colunas — as saídas e a regra no topo, depois um cartão "POSIÇÃO N · equipamento"
  // por saída, com "TROCAR ›" no slot e a chave de 48 com o estado confirmado pelo Hub. A posição livre é tracejada.
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        {back}
        <PageHeading right={<Tag>{used} de 4 em uso</Tag>}>Relés do Hub</PageHeading>
        <p className="type-text text-text">Cada saída do Hub liga e desliga um equipamento. Diga o que está ligado em cada uma.</p>
      </div>
      <div className="@container">
        <div className="grid gap-3 @min-[740px]:grid-cols-2 @min-[740px]:gap-6">
          <div className="grid min-w-0">
            <LgCard label="Saídas de relé">
              <StdTitle right={<Tag>{g.hub.name}</Tag>}>Saídas de relé</StdTitle>
              <div className="grid grid-cols-4 gap-2">
                {POSITIONS.map(n => {
                  const r = byN.get(n);
                  const free = !r?.equip_kind;
                  return (
                    <a key={n} href={`#rele-${n}`} className={`flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-lg ${free ? "border border-dashed border-input-border bg-surface text-display" : "bg-display text-surface"}`}>
                      <span className="type-digit">{n}</span>
                      <span className="type-label">{free ? "Livre" : KIND_SHORT[r!.equip_kind!]}</span>
                      <span aria-hidden className={`size-2 rounded-full ${r?.state === 1 && online ? "bg-source-highlight" : "bg-stroke-soft"}`} />
                    </a>
                  );
                })}
              </div>
              <p className="type-text text-text-secondary">Numeração igual à marcada no Hub, ao lado de cada saída.</p>
            </LgCard>
          </div>
          <div className="grid min-w-0">
            <LgCard label="Regra">
              <StdTitle right={!online ? <Tag tone="out">Hub offline</Tag> : undefined}>Só aparecem equipamentos deste ambiente</StdTitle>
              <p className="type-text text-text">Luz, exaustor e ventiladores cadastrados em Equipamentos. Cada equipamento fica em uma posição só.</p>
              {!online && <p className="type-text text-text">Dá para mudar o que está em cada posição; as chaves ficam bloqueadas até o Hub voltar.</p>}
              {g.relays.data && !g.relays.data.synced && online && <p className="type-text text-text-secondary">Enviando a configuração nova ao Hub…</p>}
              {g.relays.data?.sync_error && <p role="alert" className="type-text text-state-error">O Hub recusou a configuração nova. Tente de novo.</p>}
              {warnings.map(w => <Tag key={`${w.code}-${w.n ?? ""}`} tone="out">{w.n ? `Posição ${w.n}: ` : ""}{w.text}</Tag>)}
              <FormError message={error} />
            </LgCard>
          </div>
          {POSITIONS.map(n => {
            const r = byN.get(n);
            if (!r?.equip_kind) return (
              <div key={n} className="grid min-w-0">
                <section id={`rele-${n}`} aria-label={`Posição ${n}, livre`} className="flex h-full scroll-mt-4 flex-col gap-3 rounded-2xl border border-dashed border-input-border bg-surface p-4">
                  <StdTitle right={<Tag>Nada ligado</Tag>}>Posição {n} · Livre</StdTitle>
                  <p className="type-text text-text">{g.options.length ? "Escolha um equipamento já cadastrado neste ambiente para ligar nesta saída." : `${grow.name} ainda não tem luz, exaustor nem ventilador cadastrados. Cadastre o equipamento e volte para escolher a posição.`}</p>
                  <CardFooter>
                    <LgButton kind="secondary" label="Equipamentos" href={routes.growEquipment(id)} />
                    {g.options.length ? <LgButton label="Atribuir" onClick={() => setAssigning(n)} /> : null}
                  </CardFooter>
                </section>
              </div>
            );
            const kind = r.equip_kind;
            return (
              <div key={n} className="grid min-w-0">
                <section id={`rele-${n}`} aria-label={`Posição ${n}: ${titleOf(r)}`} className="flex h-full scroll-mt-4 flex-col gap-3 rounded-2xl border border-stroke bg-surface p-4">
                  <StdTitle right={<TitleAction onClick={() => setAssigning(n)} label={`Trocar o equipamento da posição ${n}`}>Trocar</TitleAction>}>Posição {n} · {titleOf(r)}</StdTitle>
                  <div className="flex flex-wrap gap-1.5"><Tag>{KIND_LABEL[kind]}</Tag><Tag>Modo: {MODE_LABEL[shownMode(r)]}</Tag></div>
                  <RelayControl hubId={g.hub!.id} relay={r} online={online} subject={SUBJECT[kind]} nextOn={kind === "light" ? facts.nextOn : null} size="large" />
                </section>
              </div>
            );
          })}
        </div>
      </div>

      {assigning != null && (
        <AssignPanel key={assigning} n={assigning} growName={grow.name} current={byN.get(assigning) ?? null} options={g.options} busy={save.isPending}
          equipmentHref={routes.growEquipment(id)}
          onClose={() => setAssigning(null)}
          onSave={async (opt, move) => {
            setError("");
            // Sem "desligar" antes: ao mudar o vínculo, o Hub desliga a saída sozinho (rebind). A luz segue o fotoperíodo
            // do ambiente quando ele está completo; nos outros, o modo não vai (campo ausente não muda nada).
            const body = opt
              ? { equip_kind: opt.kind, equip_key: opt.key, ...(opt.kind === "light" && facts.until && { mode: "schedule" as const }), ...(move && { move: true }) }
              : { equip_kind: null, equip_key: null };
            try {
              await save.mutateAsync({ n: assigning, body });
              setAssigning(null);
              return "ok";
            } catch (e) {
              const detail = e instanceof ApiError ? (e.response.data as { detail?: string } | null)?.detail : undefined;
              if (e instanceof ApiError && e.response.status === 409 && detail === "equipment_in_use") return "in_use";
              setAssigning(null);
              setError(relaySaveErrorText(detail));
              return "error";
            }
          }} />
      )}
    </div>
  );
}

/**
 * SN9a "O que está ligado aqui?", SN9b mover de posição, SN10b liberar. Os equipamentos já em outra posição aparecem
 * apagados com "na posição N"; escolher um deles pergunta se é para mover.
 */
function AssignPanel({ n, growName, current, options, busy, equipmentHref, onClose, onSave }: {
  n: number; growName: string; current: RelayState | null; options: EquipOption[]; busy: boolean; equipmentHref: string;
  onClose: () => void; onSave: (opt: EquipOption | null, move?: boolean) => Promise<"ok" | "in_use" | "error">;
}) {
  const currentOpt = current?.equip_kind ? options.find(o => o.kind === current.equip_kind && o.key === current.equip_key) ?? null : null;
  const [picked, setPicked] = useState<EquipOption | null>(currentOpt);
  const [ask, setAsk] = useState<"move" | "release" | null>(null);
  const confirmPick = async () => {
    if (!picked || picked === currentOpt) return onClose();
    if ((picked.at && picked.at !== n) || picked.otherHub) return setAsk("move");
    // O servidor também confere: se o equipamento já estiver em outra posição, ele responde 409 e o app pergunta.
    if (await onSave(picked) === "in_use") setAsk("move");
  };
  const subject = currentOpt ? SUBJECT[currentOpt.kind] : "o equipamento";
  const on = current?.state === 1;

  return (
    <SidePanel open onClose={onClose} title={`Posição ${n} · o que está ligado aqui?`} subtitle={`Escolha um equipamento cadastrado em ${growName}.`}>
      <div role="radiogroup" aria-label="Equipamento" className="flex flex-col gap-2">
        {options.map(o => {
          const sel = picked?.key === o.key && picked.kind === o.kind;
          const elsewhere = o.otherHub || (o.at != null && o.at !== n);
          return (
            <button key={`${o.kind}-${o.key}`} type="button" role="radio" aria-checked={sel} onClick={() => setPicked(o)}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left cursor-pointer ${sel ? "border-[1.5px] border-display bg-surface" : elsewhere ? "border-stroke bg-bg" : "border-stroke bg-surface hover:border-input-border"}`}>
              <img src={`/figma/${KIND_ICON[o.kind]}.svg`} alt="" className={`size-6 ${elsewhere && !sel ? "opacity-50" : ""}`} />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className={`text-base leading-[22px] font-semibold ${elsewhere && !sel ? "text-text-secondary" : "text-text-primary"}`}>{o.title}</span>
                <span className="flex gap-1.5"><Tag>{KIND_LABEL[o.kind]}</Tag><Tag>{o.otherHub ? "Em outro Hub" : o.at == null ? "Livre" : o.at === n ? "Nesta posição" : `Na posição ${o.at}`}</Tag></span>
              </span>
              <span aria-hidden className={`flex size-6 items-center justify-center rounded-full border-[1.5px] ${sel ? "border-display" : "border-stroke-soft"}`}>{sel && <span className="size-3 rounded-full bg-display" />}</span>
            </button>
          );
        })}
      </div>
      <p className="text-sm leading-5 text-text-secondary">Já está em outra posição? Escolha mesmo assim: o app pergunta se é para mover.</p>
      <Link href={equipmentHref} className="font-label flex min-h-12 items-center justify-center rounded-lg border border-dashed border-input-border text-[17px] text-text-primary uppercase hover:bg-surface-high">+ Cadastrar outro equipamento</Link>
      <div className="flex gap-2.5">
        <LgButton kind="secondary" label="Cancelar" onClick={onClose} />
        <LgButton label={busy ? "Salvando…" : "Atribuir"} disabled={busy} onClick={() => void confirmPick()} />
      </div>
      {currentOpt && <button type="button" onClick={() => setAsk("release")} className="min-h-11 text-sm font-semibold text-state-error hover:underline cursor-pointer">Liberar a posição {n}</button>}

      <ConfirmDialog open={ask === "move"} busy={busy} confirm="Mover"
        title={picked ? `Mover ${SUBJECT[picked.kind]} para a posição ${n}?` : ""}
        message={picked ? `${picked.title} sai ${picked.at ? `da posição ${picked.at}` : "da posição em que está"}, que fica livre. Confira se o cabo dele está na saída ${n} do Hub antes de confirmar.` : ""}
        onCancel={() => setAsk(null)} onConfirm={() => { setAsk(null); void onSave(picked, true); }} />
      <ConfirmDialog open={ask === "release"} busy={busy} destructive={on} confirm={on ? "Desligar e liberar" : "Liberar"}
        title={`Liberar a posição ${n}?`}
        message={on ? `${subject.charAt(0).toUpperCase()}${subject.slice(1)} está ${subject === "a luz" ? "ligada" : "ligado"} por esta saída. Ao liberar, o app desliga a posição ${n} e deixa de controlar ${subject}.` : `O app deixa de controlar ${subject} por esta saída.`}
        onCancel={() => setAsk(null)} onConfirm={() => { setAsk(null); void onSave(null); }} />
    </SidePanel>
  );
}
