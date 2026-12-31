"use client";

/* eslint-disable @next/next/no-img-element */
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { type PanelTone } from "@/components/grows/instruments";
import { CardFooter, CardTitle as StdTitle, GaugeM, GaugeRow, LgButton, LgCard, RowList, Tag, TitleAction } from "@/components/lg";
import { ArchivePlant } from "@/components/plants/archive-plant";
import { EstimateChange, PhaseRequestCard } from "@/components/plants/bobby-updates";
import { StrainThumb } from "@/components/plants/plant-fields";
import { PlantShopBlock } from "@/components/shop";
import { NewEventPanel } from "@/components/plants/new-event-panel";
import { RestorePlant, restoredNotice } from "@/components/plants/restore";
import { isHarvestedPlant } from "@/lib/plant-restore";
import { ActionRow, BackLink, Button, ButtonLink, Notice, PageSubtitle, PageTitle, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { backendNextAction, nextMarker, readingMarker, type SummaryV3 } from "@/lib/home-v3";
import { useBobAlerts, useEvents, useGrows, usePlant, usePlantSummaries } from "@/lib/hooks";
import { harvestEstimate, type BobbyUpdates } from "@/lib/bobby-updates";
import { ddmm } from "@/lib/local-date";
import { phaseCardView, type CycleFields } from "@/lib/plant-cycle";
import { routes } from "@/lib/routes";
import { strainKey } from "@/lib/strain-list";
import { phases } from "@/shared/constants/theme";
import { dayMonthTime, daysSinceDate, shortDayMonth } from "@/shared/lib/dates";
import { PHASE_ICON_LABEL, dayCount, dayNumber, eventLabel, eventsInLastDays, hasPlantDetails, isFeeding, isWatering, latest, nextPhase, percentText, phaseIcon, phaseStart, photoStats, shortPlantName, sortedEvents, strainTypeOptions, wateringInterval } from "@/shared/lib/plantFacts";
import { plantDisplayName, plantIllustration } from "@/shared/lib/plantIdentity";
import { environmentMeasurement } from "@/shared/lib/measurements";
import type { BobTipResponse, StrainResponse } from "@/shared/types/api";

const STRAIN_TYPE: Record<string, string> = { photo: "FOTOPERIÓDICA", auto: "AUTOFLORESCENTE" };
const SEED_TYPE: Record<string, string> = { feminized: "FEMINIZADA", regular: "REGULAR" };
const GENETICS: Record<string, string> = { indica: "INDICA", sativa: "SATIVA", hybrid: "HÍBRIDA" };
const PHASE_SHORT: Record<string, string> = { germination: "GERM.", seedling: "MUDA", veg: "VEGA", flower: "FLORA", late_flower: "FLORA", harvest: "COLHEITA", drying: "SECAGEM", curing: "CURA" };
const relative = (iso?: string | null) => { if (!iso) return null; const days = daysSinceDate(iso); return days === 0 ? "HOJE" : days === 1 ? "ONTEM" : shortDayMonth(iso)?.toUpperCase() ?? null; };
const tech = "font-label text-sm leading-[17px] text-display";

function Metric({ title, icon, value, note, tone, valueTone = "var(--color-bg)" }: { title: string; icon: ReactNode; value: string; note: string; tone: string; valueTone?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1">
      <span className={tech}>{title}</span>
      <div className="flex items-center gap-1.5 self-stretch">{icon}<div className="flex-1 py-1 text-center text-base leading-[19px] text-display"><p style={{ background: valueTone }}>{value}</p><p style={{ background: tone }}>{note}</p></div></div>
    </div>
  );
}

/**
 * Página da planta no painel (UX itens 24 e 24b; celular D2 2427:23864, web W6p 2429:24086), sobre a ficha (Figma 2160:6740;
 * 2160:6828 sem detalhes). Um cartão por bloco, com "Próxima ação" no topo; fase e registros são os blocos de sempre.
 */
export default function PlantPage() {
  const { id: plantId } = useParams<{ id: string }>();
  const [recording, setRecording] = useState(false);
  const [restored, setRestored] = useState<string | null>(null);
  const router = useRouter();
  const askArchive = useSearchParams().get("arquivar") === "1";
  const [archiving, setArchiving] = useState(askArchive);
  // Item 35: a frase que fica depois de responder ao pedido de fase, ou quando ele (ou o ajuste) já não vale.
  const [updateNotice, setUpdateNotice] = useState("");
  const plantQuery = usePlant(plantId);
  const eventsQuery = useEvents(plantId);
  const summaries = usePlantSummaries();
  const alerts = useBobAlerts();
  const grows = useGrows();
  const plant = plantQuery.data;
  const strain = useQuery({
    queryKey: ["strains", "match", plant?.strain_name], enabled: !!plant?.strain_name?.trim(),
    queryFn: () => api<StrainResponse | null>(`/strains/match?name=${encodeURIComponent(plant!.strain_name)}`).catch(() => null),
  });
  const tip = useQuery({ queryKey: ["plants", plantId, "bob-tip"], queryFn: () => api<BobTipResponse | null>(`/plants/${plantId}/bob-tip`).catch(() => null) });

  // Vindo do Início (#confirmar-fase): a ficha carrega depois do endereço, então a rolagem espera o cartão existir.
  const proposalId = (plant as BobbyUpdates | undefined)?.phase_proposal?.id;
  useEffect(() => {
    if (proposalId && window.location.hash === "#confirmar-fase") document.getElementById("confirmar-fase")?.scrollIntoView();
  }, [proposalId]);

  if (plantQuery.isPending) return <Spinner />;
  if (!plant) return <div className="flex max-w-[600px] flex-col gap-4"><BackLink fallback={routes.plants()} /><Button secondary label="Não foi possível carregar a planta. Tentar novamente" onClick={() => void plantQuery.refetch()} /></div>;

  const events = eventsQuery.data ?? [];
  const name = plantDisplayName(plant);
  const grow = grows.data?.find(g => g.id === plant.grow_id);
  const photos = photoStats(events);
  const panel = recording && <NewEventPanel open onClose={() => setRecording(false)} plantId={plant.id} growLabel={grow?.name} growId={plant.grow_id} />;
  const diaryHref = routes.plantDiary(plant.id)!;
  const add = plant.is_active;
  // Ao cancelar, tira o ?arquivar=1 do endereço, para recarregar a página não abrir a pergunta de novo.
  const archiveDialog = add && <ArchivePlant plantId={plant.id} open={archiving} onClose={() => { setArchiving(false); if (askArchive) router.replace(routes.plant(plant.id)!); }} />;
  // Planta arquivada (não colhida): "Restaurar" no topo, com o mesmo fluxo da lista de arquivadas.
  const restoreBar = <>
    {restored && <Notice title={restoredNotice(restored)} body="Ela já conta no limite de plantas do plano." />}
    {!plant.is_active && !isHarvestedPlant(plant) && <div className="flex max-w-[600px] flex-col gap-2">
      <p className="text-sm leading-5 text-text-secondary">Esta planta está arquivada. Os registros continuam disponíveis.</p>
      <RestorePlant plant={plant} onRestored={setRestored} />
    </div>}
  </>;

  const updates = plant as typeof plant & BobbyUpdates;
  const proposal = plant.is_active ? updates.phase_proposal : null;
  const start = phaseStart(plant, events);
  const proposalCard = <>
    {updateNotice && <p role="status" className="type-text rounded-2xl border border-stroke bg-surface p-4 text-text">{updateNotice}</p>}
    {proposal && <div id="confirmar-fase" className="scroll-mt-4"><PhaseRequestCard key={proposal.id} plantId={plant.id} proposal={proposal} plant={plant} growType={grow?.grow_type} since={start} onAnswer={setUpdateNotice} /></div>}
  </>;

  if (!hasPlantDetails(plant) && !photos.count) {
    const last = sortedEvents(events)[0];
    return (
      <div className="flex max-w-[600px] flex-col gap-4">
        <BackLink fallback={routes.plants()} />
        {restoreBar}
        <PageTitle>{name}</PageTitle>
        <PageSubtitle>{[grow?.name, "ainda sem foto"].filter(Boolean).join(" · ")}</PageSubtitle>
        {proposalCard}
        <Notice title={events.length === 0 ? "Nenhum registro ainda" : events.length === 1 ? (["note", "observation"].includes(last?.event_type ?? "") ? "Uma nota registrada" : "Um registro feito") : `${events.length} registros feitos`}
          body="Seu histórico fica disponível mesmo com poucos detalhes." meta={last ? `${shortDayMonth(last.event_date)} · ${(eventLabel(last, plant.strain_type, grow?.grow_type) ?? "registro").toLowerCase()} manual` : undefined} />
        <ButtonLink label={`Abrir diário da ${shortPlantName(name)}`} href={diaryHref} />
        {add && <Button secondary label="Novo registro" onClick={() => setRecording(true)} />}
        <ActionRow title="Detalhes não informados" body="Você pode completar depois." href={routes.plantInfo(plant.id)} />
        {add && <ActionRow title="Arquivar planta" body="O histórico continua disponível." onClick={() => setArchiving(true)} />}
        {panel}
        {archiveDialog}
      </div>
    );
  }

  const summary = summaries.data?.[plant.id];
  const alert = alerts.data?.alerts.find(a => a.plant_id === plant.id);
  const watering = latest(events, isWatering);
  const feeding = latest(events, isFeeding);
  const interval = wateringInterval(events);
  const last = sortedEvents(events)[0];
  const week = eventsInLastDays(events);
  const next = nextPhase(plant.current_phase);
  const phaseDays = start ? dayNumber(daysSinceDate(start)) : null;
  const lifeDays = plant.germination_date ? dayNumber(daysSinceDate(plant.germination_date)) : null;
  const appDays = dayNumber(daysSinceDate(plant.created_at));
  const thc = percentText(strain.data?.thc_pct);
  // Item 35: o ciclo vem na planta e também no resumo; vale o primeiro que o trouxer.
  const planted = plant as typeof plant & CycleFields;
  const phaseView = phaseCardView({ phase: plant.current_phase, phaseDays, flowerDays: plant.expected_harvest_days, cycle: planted.cycle_day != null ? planted : summary as CycleFields | undefined });
  const harvest = add ? harvestEstimate(updates.harvest_estimate_date) : null;
  const change = add ? updates.last_bobby_change : null;
  const icon = phaseIcon(phaseView.likelyPhase ?? plant.current_phase);
  const tags: [string, PanelTone][] = [
    [[plant.pot_label, plant.pot_volume_liters && `${plant.pot_volume_liters} L`, plant.substrate].filter(Boolean).join(" · ").toUpperCase(), "neutral"],
    [STRAIN_TYPE[plant.strain_type] ?? "", "neutral"], [SEED_TYPE[plant.seed_type] ?? "", "neutral"],
    [photos.count ? `${photos.count} ${photos.count === 1 ? "FOTO" : "FOTOS"} · ÚLT. ${ddmm(photos.last)}` : "", "stable"],
    [plant.genetics ? GENETICS[plant.genetics] : "", "neutral"],
    [thc ? `THC ${thc} · BANCO DE STRAINS` : "", "stable"],
  ];
  const temperature = summary?.temperature?.value ?? summary?.last_temperature_c ?? null;
  const humidity = summary?.humidity?.value ?? summary?.last_humidity_rh ?? null;
  const v = (n: string) => `var(--color-${n})`;

  // Item 24 (W6p): "Próxima ação" no topo, um cartão por bloco, as peças do painel.
  const s = summary as (typeof summary & SummaryV3) | undefined;
  const fromBackend = backendNextAction(s);
  const nextLabel = fromBackend ? nextMarker(fromBackend, s?.last_watering_at) : alert ? nextMarker({ text: alert.message, watering: alert.action === "watering" }, s?.last_watering_at) : null;
  const nextHref = fromBackend ? (fromBackend.watering ? diaryHref : routes.bobbyObservation(plant.id)) : alert ? routes.bobbyObservation(plant.id) : null;
  const base = interval
    ? `Base: ${interval.count} regas no diário · intervalo médio de ${interval.days} ${interval.days === 1 ? "dia" : "dias"}.${watering ? ` A última foi ${relative(watering.event_date)?.toLowerCase()}.` : ""}`
    : fromBackend ? fromBackend.text : alert?.message ?? (last ? `Último registro: ${(eventLabel(last, plant.strain_type, grow?.grow_type) ?? "registro").toLowerCase()}, ${relative(last.event_date)?.toLowerCase()}.` : "Nenhum registro ainda. O primeiro registro ajuda o Bobby a acompanhar a planta.");
  const cover = s?.cover_image_url ?? null;
  const realPhoto = !!cover && cover === (s?.latest_photo_url ?? null);
  const growTemp = environmentMeasurement(grow?.env, "temperature"), growRh = environmentMeasurement(grow?.env, "humidity");

  // Item 30 · lote 2 (W35 2504:1415): títulos e slots padrão, rodapé de 2 botões, mostradores M e a grade de Registros
  // neutra (sem as 4 cores). A fase e a grade mantêm o desenho; só a moldura muda.
  const photoCard = (
    <LgCard label={name} className="!h-auto">
      <Link href={routes.plantPhotos(plant.id)} aria-label="Fotos da planta" className="relative flex h-[240px] items-center justify-center">
        <img src={cover || summary?.strain_image_url || `/figma/plant-${plantIllustration(plant.id)}.png`} alt={realPhoto ? "" : "Imagem ilustrativa"} className={`h-[240px] w-full rounded-lg ${realPhoto ? "object-cover" : "object-contain"}`} />
        {!realPhoto && <span className="absolute bottom-1 left-1"><Tag>Ilustrativa</Tag></span>}
      </Link>
      <h1 id="plant-name" className="type-h1 text-display">{name}</h1>
      <div className="flex flex-wrap gap-1.5">{tags.filter(([label]) => label).map(([label]) => <Tag key={label}>{label}</Tag>)}</div>
    </LgCard>
  );
  const growCard = grow && (
    <LgCard label={`Ambiente ${grow.name}`} className="!h-auto">
      <StdTitle right={<TitleAction href={routes.growPanel(grow.id)}>Abrir painel</TitleAction>}>{grow.name}</StdTitle>
      <GaugeRow>
        <GaugeM label="Temperatura" value={growTemp.value == null ? null : Math.round(growTemp.value)} unit="°" caption={growTemp.value == null ? "Sem leitura" : readingMarker(growTemp, null).text} />
        <GaugeM label="Umidade" value={growRh.value == null ? null : Math.round(growRh.value)} unit="%" caption={growRh.value == null ? "Sem leitura" : readingMarker(growRh, null).text} />
      </GaugeRow>
    </LgCard>
  );
  const nextCard = (
    <LgCard label="Próxima ação" className="!h-auto">
      <StdTitle right={interval ? <Tag>Base: diário</Tag> : undefined}>Próxima ação</StdTitle>
      {nextLabel ? (nextHref ? <Link href={nextHref} className="self-start hover:opacity-80"><Tag tone="action">{nextLabel}</Tag></Link> : <Tag tone="action">{nextLabel}</Tag>) : <Tag>Nada pendente</Tag>}
      <p className="type-text text-text">{base}</p>
      <CardFooter>
        <LgButton kind="secondary" label="Bobby" href={routes.bobbyWith({ plantId: plant.id })} />
        {add && <LgButton label="Registrar" onClick={() => setRecording(true)} />}
      </CardFooter>
    </LgCard>
  );
  const phaseCard = (
    <LgCard label="Fase" className="!h-auto">
      <StdTitle right={phaseView.title ? <Tag>{phaseView.title}</Tag> : undefined}>Fase</StdTitle>
      <div className="flex items-stretch gap-2">
        <div className="flex min-w-[53px] flex-col items-center justify-center">{icon && <img src={`/figma/phase-${icon}.svg`} alt="" />}<span className="type-text text-display">{icon ? PHASE_ICON_LABEL[icon] : PHASE_SHORT[plant.current_phase] ?? "—"}</span></div>
        <div className="flex w-[55px] flex-col items-center justify-center gap-0.5 rounded-lg border border-display py-1"><span className="type-text">TEMPO</span><span className="h-px self-stretch bg-stroke" /><span className="text-[26px] leading-[31px] font-black text-display">{phaseView.time ?? "—"}</span><span className="type-text">{phaseView.time === 1 ? "dia" : "dias"}</span></div>
        <div className="flex flex-1 flex-col items-center gap-1 overflow-hidden rounded-lg border border-display">
          <div className="type-text flex flex-wrap justify-center gap-x-1 px-1 pt-1.5 text-center"><span>DIAS</span><span>{phaseView.days}</span></div>
          <span className="h-px self-stretch bg-stroke" />
          {/* Uma por dia, em colunas fixas: a última linha começa à esquerda, alinhada com as de cima. */}
          <div className="grid w-full grid-cols-[repeat(auto-fit,9px)] justify-center gap-[3px] px-1 pb-1.5" aria-hidden>{Array.from({ length: phaseView.totalDots }, (_, i) => <span key={i} className="h-[9px] w-[9px] rounded-full" style={{ background: i < phaseView.dots ? v("display") : v("stroke-soft") }} />)}</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {phaseView.likelyPhase && <Tag>Fase provável: {phases[phaseView.likelyPhase]?.label ?? "—"}</Tag>}
        {next && <Tag tone="action">Próxima fase: {phases[next]?.label}</Tag>}
        {plant.germination_date && <><Tag>Germinou {ddmm(plant.germination_date)}</Tag><Tag>{dayCount(lifeDays!)} de vida</Tag></>}
        <Tag>No app: {dayCount(appDays)}</Tag>
        {harvest && <Tag>Colheita estimada: {ddmm(harvest)}</Tag>}
      </div>
      {change?.field === "cycle_total_days" && <EstimateChange plantId={plant.id} change={change} onStale={setUpdateNotice} />}
      <CardFooter>
        <LgButton kind="secondary" label="Ver diário" href={diaryHref} />
        {/* "MUDAR FASE →" faz o que o lápis da Fase fazia: abre as informações da planta. */}
        <LgButton label="Mudar fase" href={routes.plantInfo(plant.id)} />
      </CardFooter>
    </LgCard>
  );
  const linksCard = (
    <LgCard label="Mais" className="!h-auto">
      <StdTitle>Mais</StdTitle>
      <RowList rows={[
        { title: "Diário completo", body: `${events.length} ${events.length === 1 ? "registro" : "registros"} desta planta.`, href: diaryHref },
        { title: "Fotos da planta", body: photos.count ? `${photos.count} ${photos.count === 1 ? "imagem" : "imagens"} no histórico` : "Nenhuma imagem no histórico", href: routes.plantPhotos(plant.id) },
        // Só com o backend do item 35: antes dele, o campo não vem.
        ...(updates.last_bobby_change !== undefined ? [{ title: "Mudanças do Bobby", body: "O que mudou, quando e por quê.", href: routes.plantChanges(plant.id) }] : []),
        { title: "Informações da planta", body: "Nome, variedade, tipo, fase e data.", href: routes.plantInfo(plant.id) },
        ...(add ? [{ title: "Arquivar planta", body: "O histórico continua disponível.", onClick: () => setArchiving(true) }] : []),
      ]} />
    </LgCard>
  );
  // Item 34 (VR·W2): a variedade com "EDITAR ›". A imagem é a mesma do resumo, que o servidor acha pelo nome.
  const variety = plant.strain_name?.trim();
  // O resumo só cobre as plantas ativas; na arquivada, vale a ficha da variedade quando o nome é o mesmo.
  const bank = strain.data as (StrainResponse & { image_url?: string | null }) | null | undefined;
  const varietyImage = summary?.strain_image_url ?? (bank && variety && strainKey(bank.name) === strainKey(variety) ? bank.image_url : null);
  const strainCard = (
    <LgCard label="Variedade" className="!h-auto">
      <StdTitle right={<TitleAction href={routes.plantInfo(plant.id)} label="Editar a variedade">Editar</TitleAction>}>Variedade</StdTitle>
      {variety ? (
        <div className="flex items-center gap-3">
          <StrainThumb src={varietyImage} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="type-strong break-words text-display">{variety}</p>
            <p className="text-xs leading-[14px] text-text-secondary">{plant.strain_type === "unknown" ? "Tipo não informado" : strainTypeOptions.find(o => o.value === plant.strain_type)?.label}</p>
          </div>
        </div>
      ) : <p className="type-text text-text-secondary">Variedade não informada</p>}
    </LgCard>
  );
  const neutral = v("bg");
  const recordsCard = (
    <LgCard label="Registros" className="!h-auto">
      <StdTitle right={<Tag>{week} na semana</Tag>}>Registros</StdTitle>
      <div className="flex items-center gap-1.5">
        <Metric title="REGA" icon={<img src="/figma/watering.svg" alt="" />} value={watering?.water_volume_ml != null ? `${watering.water_volume_ml}ml` : "—"} note={relative(watering?.event_date) ?? "SEM REGISTRO"} tone={neutral} />
        <span className="w-px self-stretch bg-stroke" />
        <Metric title="NUTRI" icon={<img src="/figma/fert.svg" alt="" />} value={feeding?.ppm != null ? `${feeding.ppm}ppm` : "—"} note={relative(feeding?.event_date) ?? "SEM REGISTRO"} tone={neutral} />
      </div>
      <div className="h-px bg-stroke" />
      <div className="flex items-center gap-1.5">
        <Metric title="VPD" icon={<img src="/figma/light.svg" alt="" width={37} height={35} />} value="—" note="SEM LEITURA" tone={neutral} />
        <span className="w-px self-stretch bg-stroke" />
        <Metric title="AMBIENTE" icon={<img src="/figma/temperature.svg" alt="" width={41} height={38} />} value={temperature != null ? `${Math.round(temperature)}º C` : "—"} note={humidity != null ? `${Math.round(humidity)}% UR` : "SEM LEITURA"} tone={neutral} />
      </div>
      {last && <div className="flex flex-wrap gap-1.5"><Tag>Último: {dayMonthTime(last.event_date, " ")}</Tag></div>}
      <CardFooter>
        <LgButton kind="secondary" label="Diário" href={diaryHref} />
        {add && <LgButton label="Novo registro" onClick={() => setRecording(true)} />}
      </CardFooter>
    </LgCard>
  );
  const bobbyCard = (
    <LgCard tone="bobby" label="Acompanhamento do Bobby" className="!h-auto">
      <StdTitle>Acompanhamento do Bobby</StdTitle>
      <p className="type-text text-text">{alert?.message ?? tip.data?.tip ?? "Nenhuma observação retornada para esta planta. Você pode conversar sobre os registros com o Bobby."}</p>
      <CardFooter>
        <LgButton kind="secondary" label="Ver registro" href={routes.bobbyObservation(plant.id)} />
        {add ? <LgButton label="Registrar" onClick={() => setRecording(true)} /> : <LgButton label="Bobby" href={routes.bobbyWith({ plantId: plant.id })} />}
      </CardFooter>
    </LgCard>
  );

  // W35 e BA·W2: 2 colunas — a planta, a variedade, a próxima ação e o ambiente | o pedido de fase, a fase, os registros,
  // o Bobby e "Mais". Celular (A35): empilhado.
  return (
    <>
      <BackLink fallback={routes.plants()} />
      {restoreBar}
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-3 lg:gap-6">{photoCard}{strainCard}{nextCard}{growCard}</div>
        <div className="flex flex-col gap-3 lg:gap-6">{proposalCard}{phaseCard}{recordsCard}{bobbyCard}<PlantShopBlock plantId={plant.id} />{linksCard}</div>
      </div>
      {panel}
      {archiveDialog}
    </>
  );
}
