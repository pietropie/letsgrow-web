"use client";

/* eslint-disable @next/next/no-img-element */
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { CardTitle, LgButton, LgCard, Tag } from "@/components/lg";
import { LgField, LgSelect, TypeField } from "@/components/plants/plant-fields";
import { StrainField } from "@/components/plants/strain-field";
import { ActionRow, BackLink, Button, ButtonLink, FormError, Notice, PageSubtitle, PageTitle, Spinner, TextField } from "@/components/ui";
import { useCreatePlant, useGrows, useRememberedGrow, useStrains } from "@/lib/hooks";
import { routes } from "@/lib/routes";
import { findStrain, suggestedType } from "@/lib/strain-list";
import { parseBrDate } from "@/shared/lib/dates";
import { getErrorMessage, planLimitMessage } from "@/shared/lib/errors";
import type { PlantResponse } from "@/shared/types/api";

type Step = "name" | "details" | "created";

export default function NewPlantPage() {
  return <Suspense fallback={<Spinner />}><NewPlant /></Suspense>;
}

/**
 * Nova planta (UX item 34; Figma VR·W1 2522:266): nome, variedade e tipo na primeira tela, com a ilustração da variedade.
 * A data e o recipiente seguem em "Detalhes opcionais" (2160:5834); depois de salvar, "Planta cadastrada" (2160:5918).
 */
function NewPlant() {
  const params = useSearchParams();
  const [remembered] = useRememberedGrow();
  const grows = useGrows();
  const active = (grows.data ?? []).filter(g => g.status === "active");
  const [choice, setChoice] = useState("");
  const growId = choice || (active.find(g => g.id === params.get("ambiente")) ?? active.find(g => g.id === remembered) ?? active[0])?.id || "";
  const [step, setStep] = useState<Step>("name");
  const [name, setName] = useState("");
  const [strain, setStrain] = useState("");
  /** O tipo que a pessoa escolheu e para qual variedade; null: vale a sugestão da variedade, se houver. */
  const [typeChoice, setTypeChoice] = useState<{ value: string; strain: string } | null>(null);
  const [startDate, setStartDate] = useState("");
  const [container, setContainer] = useState("");
  const [error, setError] = useState("");
  const [planLimited, setPlanLimited] = useState(false);
  const [created, setCreated] = useState<PlantResponse | null>(null);
  const create = useCreatePlant();
  const grow = active.find(g => g.id === growId);
  const strains = useStrains(!!strain);
  const listed = findStrain(strains.data, strain);
  const suggestion = suggestedType(listed);
  const strainType = typeChoice?.value ?? suggestion ?? "unknown";

  function save(e?: FormEvent) {
    e?.preventDefault();
    if (create.isPending) return;
    setPlanLimited(false);
    if (!name.trim()) { setStep("name"); setError("Dê um nome ou apelido à planta."); return; }
    if (!grow) { setError("Escolha um ambiente para a planta."); return; }
    const germination = parseBrDate(startDate);
    if (germination === "invalid") { setStep("details"); setError("Use a data no formato DD/MM/AAAA, sem datas futuras, ou deixe em branco."); return; }
    setError("");
    // O desconhecido fica desconhecido: nenhuma fase, genética ou tipo de semente é inferido.
    create.mutate({ display_name: name.trim(), strain_name: listed?.name ?? strain.trim(), strain_type: strainType as "unknown", seed_type: "unknown", genetics: null, grow_id: grow.id, pot_label: container.trim() || null, germination_date: germination, current_phase: "unknown" }, {
      onSuccess: plant => { setCreated(plant); setStep("created"); },
      onError: err => { setError(getErrorMessage(err, "Não foi possível salvar a planta. Tente novamente.")); setPlanLimited(!!planLimitMessage(err)); },
    });
  }

  if (step === "created" && created) {
    return (
      <div className="flex max-w-[600px] flex-col gap-4">
        <PageTitle>Planta cadastrada</PageTitle>
        <PageSubtitle>{[created.display_name || created.strain_name, grow?.name].filter(Boolean).join(" · ")}</PageSubtitle>
        <Notice title="Seu histórico começa quando quiser" body="Uma nota já basta. Você também pode voltar depois." />
        <ButtonLink label="Fazer minha primeira nota" href={routes.plantDiary(created.id, { novo: true })!} replace />
        <ButtonLink secondary label="Abrir diário vazio" href={routes.plantDiary(created.id)!} replace />
      </div>
    );
  }
  if (step === "details") {
    return (
      <form className="flex max-w-[600px] flex-col gap-4" noValidate onSubmit={e => { e.preventDefault(); setError(""); setStep("name"); }}>
        <button type="button" onClick={() => setStep("name")} className="flex min-h-11 items-center gap-2 self-start px-1 text-sm font-semibold cursor-pointer">‹ Voltar</button>
        <PageTitle>Detalhes opcionais</PageTitle>
        <PageSubtitle>Não saber também é uma resposta.</PageSubtitle>
        <ActionRow title="Entender os nomes dos campos" body="Uma explicação curta, sem preencher por você." href={routes.termHelp()} />
        <TextField label="Data inicial" placeholder="Não informada" hint="Você pode completar depois. Formato DD/MM/AAAA." value={startDate} onChange={e => setStartDate(e.target.value)} inputMode="numeric" />
        <TextField label="Recipiente" placeholder="Não informado" hint="Opcional. Não muda a organização do diário." value={container} onChange={e => setContainer(e.target.value)} />
        <FormError message={error} />
        <Button type="submit" label="Guardar e voltar" />
        <Button secondary label="Pular detalhes" onClick={() => { setStartDate(""); setContainer(""); setError(""); setStep("name"); }} />
      </form>
    );
  }
  return (
    <form onSubmit={save} className="flex max-w-[600px] flex-col gap-4" noValidate>
      <BackLink fallback={routes.plants()} />
      <h1 className="type-h1 text-display">Nova planta</h1>
      <LgCard label="Planta" className="!h-auto">
        <CardTitle>Planta</CardTitle>
        <LgField label="Nome ou apelido" placeholder="Minha planta" value={name} onChange={e => setName(e.target.value)} autoCapitalize="sentences" />
        {active.length > 0 && <LgSelect label="Ambiente" value={growId} options={active.map(g => ({ value: g.id, label: g.name }))} onChange={setChoice} />}
        <StrainField value={strain} onChange={setStrain} />
        <TypeField value={strainType} onChange={value => setTypeChoice({ value, strain })} marked={!typeChoice && !!suggestion}
          offer={typeChoice && typeChoice.strain !== strain && suggestion !== typeChoice.value ? suggestion : null} />
      </LgCard>
      {listed?.image_url && (
        <LgCard label="Imagem" className="!h-auto">
          <CardTitle>Imagem</CardTitle>
          <div className="relative h-[180px] rounded-2xl border border-stroke bg-surface">
            <img src={listed.image_url} alt={`Ilustração de ${listed.name}`} className="size-full rounded-2xl object-contain" />
            <span className="absolute top-2 left-2 flex"><Tag>Ilustrativa</Tag></span>
          </div>
          <p className="text-xs leading-[14px] text-text-secondary">Quando você adicionar uma foto da planta, ela fica no lugar desta.</p>
        </LgCard>
      )}
      {grows.isPending ? <Spinner /> : grows.isError ? <Button secondary label="Não foi possível carregar os ambientes. Tentar novamente" onClick={() => void grows.refetch()} />
        : !active.length && <><Notice title="Primeiro, um ambiente" body="Toda planta fica em um ambiente. Dê um nome ao seu espaço para continuar." /><ButtonLink secondary label="Começar pelo ambiente" href={routes.newGrow()!} /></>}
      <ActionRow title="Adicionar detalhes opcionais" body="Data inicial e recipiente." onClick={() => setStep("details")} />
      <FormError message={error} />
      {planLimited && <PageSubtitle>Os planos podem ser vistos no app no celular.</PageSubtitle>}
      <div className="flex"><LgButton type="submit" label={create.isPending ? "Salvando…" : "Salvar planta"} disabled={!grow || create.isPending} /></div>
      <PageSubtitle>Não precisa informar variedade, foto ou recipiente agora.</PageSubtitle>
    </form>
  );
}
