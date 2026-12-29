"use client";

import { useState } from "react";
import { EnvCard } from "@/components/home/home-cards";
import { GrowPlaceFlow, type PlaceMode } from "@/components/home/place-flow";
import { CardFooter, CardTitle, GaugeM, LgButton, LgCard, PageHeading, Tag } from "@/components/lg";
import { AddCard, LinkCard } from "@/components/panel";
import { Button, Spinner } from "@/components/ui";
import { usePlanConfigs } from "@/lib/account";
import { useActivePlants, useBobAlerts, useGrows, useMinuteOfDay, usePlantSummaries, useWeather } from "@/lib/hooks";
import { localClimate, wantsLocalClimate } from "@/lib/local-climate";
import { growPanelProps, type GrowNextAction } from "@/lib/panel-props";
import { normalizePlan } from "@/lib/plans";
import { useRecommendation } from "@/lib/recommendation-client";
import { routes } from "@/lib/routes";
import { attentionItems } from "@/shared/lib/homeClimate";
import { environmentMeasurement } from "@/shared/lib/measurements";
import type { GrowSummary } from "@/shared/types/api";

/** Faixas e medidas que o GET /grows vai passar a mandar (item 22, dependência 1); opcionais até lá. */
type GrowWithTargets = GrowSummary & {
  target_temp_c?: number | null; target_humidity_rh?: number | null; tent_width_cm?: number | null; tent_depth_cm?: number | null; tent_height_cm?: number | null;
  photoperiod_on_at?: string | null; active_phases?: Record<string, number> | null; next_action?: GrowNextAction;
};

/** Cada cartão pede o clima do próprio local, e só quando falta a leitura de temperatura (item 36). */
function GrowCard(p: Omit<Parameters<typeof growPanelProps>[0], "grow" | "climate"> & { grow: GrowWithTargets }) {
  const reading = environmentMeasurement(p.grow.env, "temperature").value;
  const weather = useWeather(p.grow.id, wantsLocalClimate(p.grow, reading)).data;
  const [placeMode, setPlaceMode] = useState<PlaceMode>(null);
  return (
    <>
      <EnvCard {...growPanelProps({ ...p, climate: localClimate(p.grow, reading, weather) })} onSetPlace={() => setPlaceMode("place")} />
      <GrowPlaceFlow growId={p.grow.id} growName={p.grow.name} mode={placeMode} onClose={() => setPlaceMode(null)} />
    </>
  );
}

/**
 * Seus ambientes v2 no painel (UX itens 22 e 23b; web W2p 2423:24132, celular G1p 2422:23488, estados E6–E8
 * 2424:23590). Uma lista de cartões, um por ambiente; "ABRIR PAINEL" leva ao painel de sempre. O limite do plano vem
 * do /billing/recommendation (usado de total) e, com motivo e plano à venda, a recomendação sem preço.
 */
export default function GrowsPage() {
  const grows = useGrows();
  const plants = useActivePlants();
  const summaries = usePlantSummaries();
  const alerts = useBobAlerts();
  const recommendation = useRecommendation();
  const planConfigs = usePlanConfigs().data;
  const minute = useMinuteOfDay();
  const active = (grows.data ?? []).filter(g => g.status === "active") as GrowWithTargets[];
  const archivedCount = (grows.data ?? []).filter(g => g.status === "abandoned").length;
  const rec = recommendation.status === "ok" ? recommendation.rec : null;
  const usage = rec?.usage.grows;
  const unlimited = !usage || usage.total == null || usage.total >= 9999;
  const atLimit = !!usage && !unlimited && usage.used >= usage.total!;
  const label = (key: string | null | undefined) => key ? planConfigs?.find(p => p.plan_key === normalizePlan(key))?.label ?? null : null;
  const recLabel = label(rec?.plan_key);
  const covers = !!rec?.plan_key && rec.reasons.includes("grows_limit") && rec.covers.includes("grows_limit") && !!recLabel;
  const growsTo = rec?.changes.find(c => c.key === "grows")?.to;

  // W32 (item 30, lote 1): o uso do plano vira uma tag à direita do título, rosa no limite.
  const header = (
    <PageHeading right={usage && (unlimited
      ? <Tag>{usage.used} {usage.used === 1 ? "ambiente" : "ambientes"}</Tag>
      : <Tag tone={atLimit ? "out" : "plain"}>{usage.used} de {usage.total}</Tag>)}>Seus ambientes</PageHeading>
  );

  const limitCard = atLimit && (
    <LgCard label="Limite do plano">
      <CardTitle right={<Tag>{usage!.used} de {usage!.total}</Tag>}>Limite do plano</CardTitle>
      <p className="type-text text-text">Você usa {usage!.used} de {usage!.total} {usage!.total === 1 ? "ambiente" : "ambientes"} do seu plano.{covers ? (typeof growsTo === "number" ? ` O plano ${recLabel} permite ${growsTo} ambientes.` : growsTo === null ? ` O plano ${recLabel} não tem limite de ambientes.` : "") : ""}</p>
      {covers && <CardFooter><LgButton label="Ver o plano" href={routes.plans()} /></CardFooter>}
    </LgCard>
  );
  const archivedRow = archivedCount > 0 && (
    <LinkCard href={routes.archivedGrows()} title="Ambientes arquivados" body={`${archivedCount === 1 ? "1 ambiente" : `${archivedCount} ambientes`} · o histórico continua disponível.`} />
  );

  if (grows.isPending) return <>{header}<Spinner /></>;
  if (grows.isError) return <>{header}<div className="max-w-[600px]"><Button secondary label="Não foi possível carregar. Tentar novamente" onClick={() => void grows.refetch()} /></div></>;

  if (!active.length) {
    // E8: vazio, com a linha de arquivados.
    return (
      <>
        {header}
        <div className="flex max-w-[600px] flex-col gap-3">
          <LgCard label="Nenhum ambiente">
            <CardTitle>Nenhum ambiente</CardTitle>
            <div className="flex items-center gap-3">
              <GaugeM label="Temperatura" value={null} unit="°" />
              <p className="type-text text-text">{archivedCount ? "Nenhum ambiente ativo. Crie um novo ou restaure um arquivado; o histórico continua disponível." : "Nenhum ambiente ainda. O ambiente guarda as leituras, a luz e os equipamentos."}</p>
            </div>
            <CardFooter><LgButton label="Adicionar ambiente" href={routes.newGrow()} /></CardFooter>
          </LgCard>
          {archivedRow}
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      {/* W32: uma grade só, cartões com a mesma altura por linha; 3 colunas quando cabem cartões de ~360, como no Início. */}
      <div className="@container">
      <div className="grid gap-3 @min-[740px]:grid-cols-2 @min-[740px]:gap-6 @min-[1120px]:grid-cols-3">
          {active.map(g => {
            const growPlants = (plants.data ?? []).filter(p => p.grow_id === g.id);
            const ids = new Set(growPlants.map(p => p.id));
            const items = attentionItems({
              growId: g.id, growName: g.name,
              temperature: environmentMeasurement(g.env, "temperature"), humidity: environmentMeasurement(g.env, "humidity"),
              targetTemp: g.target_temp_c, targetRh: g.target_humidity_rh,
              alerts: (alerts.data?.alerts ?? []).filter(a => ids.has(a.plant_id)),
              lastWatering: Object.fromEntries(growPlants.map(p => [p.id, summaries.data?.[p.id]?.last_watering_at])),
            }).items;
            return <div key={g.id} className="grid min-w-0"><GrowCard {...{ grow: g, plantCount: g.active_plant_count, items, minute, showDays: true }} /></div>;
          })}
        {limitCard}
        {!atLimit && <AddCard href={routes.newGrow()} label="Adicionar ambiente" hint="Um espaço simples também pode ser um ambiente." />}
        {archivedRow && <div className="flex flex-col @min-[740px]:col-span-2 @min-[1120px]:col-span-3">{archivedRow}</div>}
      </div>
      </div>
    </>
  );
}
