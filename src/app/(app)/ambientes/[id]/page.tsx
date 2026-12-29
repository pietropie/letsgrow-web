"use client";

/* eslint-disable @next/next/no-img-element */
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { NoPlaceLine } from "@/components/home/home-cards";
import { GrowPicker, GrowPlaceFlow, type PlaceMode } from "@/components/home/place-flow";
import { ExhaustDimmer, PhotoperiodDial, PpfdGauge } from "@/components/grows/instruments";
import { RelayControl } from "@/components/relays/relay-ui";
import { SUBJECT, scheduleFacts, useGrowRelays } from "@/components/relays/grow-relays";
import { SensorsBlock } from "@/components/sensors/panel-block";
import { GrowShopBlock } from "@/components/shop";
import { CardFooter, CardTitle as StdTitle, GaugeM, GaugeRow, LgButton, LgCard, PageHeading, RowList, Tag, TitleAction } from "@/components/lg";
import { BackLink, Button, Spinner } from "@/components/ui";
import { backendNextAction, nextAction, nextMarker, readingMarker, type SummaryV3 } from "@/lib/home-v3";
import { api } from "@/lib/api";
import { useBobAlerts, useGrow, useGrowPlants, useGrows, useIdealRanges, useMinuteOfDay, usePlantSummaries, useRememberedGrow, useWeather } from "@/lib/hooks";
import { phaseMixLine } from "@/shared/lib/bobbyChanges";
import { localClimate, wantsLocalClimate } from "@/lib/local-climate";
import { MODE_LINE, shownMode, type EquipKind } from "@/lib/relays";
import { routes } from "@/lib/routes";
import { useSensorScreen } from "@/lib/sensor-screen";
import { dayMonthTime } from "@/shared/lib/dates";
import { hasExhaust } from "@/shared/lib/exhaustDimmer";
import { carbonFilterLabel, exhaustDescription, fans, growTypeLabel, lightDescription, locationLabel } from "@/shared/lib/growEquipment";
import { attentionItems, growChoiceLine } from "@/shared/lib/homeClimate";
import { dialProgress, durationLabel, formatClock, offMinute, photoperiodText, scheduleFromGrow } from "@/shared/lib/lightSchedule";
import { environmentMeasurement } from "@/shared/lib/measurements";
import { phaseDay } from "@/shared/lib/phaseDay";
import { plantCount } from "@/shared/lib/plantFacts";
import { plantDisplayName } from "@/shared/lib/plantIdentity";
import type { EquipmentKind } from "@/shared/lib/equipmentForms";
import type { GrowResponse } from "@/shared/types/api";

const PHASE_TAG: Record<string, string> = { germination: "GERMINAÇÃO", seedling: "MUDA", veg: "VEGA", flower: "FLORA", late_flower: "FLORA FINAL", harvest: "COLHEITA", drying: "SECAGEM", curing: "CURA" };
function Field({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center gap-2"><span className="font-label text-sm leading-4 text-display">{label}</span><span className="flex-1 bg-bg text-center text-sm leading-[17px] text-display">{value}</span></div>;
}

/**
 * Painel do ambiente no painel (UX itens 24 e 24b; celular D1 2427:23503, web W5p 2429:23825). Um cartão por bloco, com
 * "Precisa de atenção" no topo; iluminação (PPFD e timer), exaustão (knob) e ventilação são os blocos de sempre.
 */
export default function GrowPanelPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const client = useQueryClient();
  const grows = useGrows();
  const growQuery = useGrow(id);
  const plantsQuery = useGrowPlants(id);
  const summaries = usePlantSummaries();
  const alerts = useBobAlerts();
  const [, select] = useRememberedGrow();
  const [picker, setPicker] = useState(false);
  const [placeMode, setPlaceMode] = useState<PlaceMode>(null);
  const minute = useMinuteOfDay();
  const relayKit = useGrowRelays(growQuery.data);
  const growPlantIds = new Set((plantsQuery.data ?? []).map(p => p.id));
  const sensorData = useSensorScreen(id, {
    growName: growQuery.data?.name ?? "Ambiente", lightOn: scheduleFacts(growQuery.data, minute).lit,
    plantName: pid => { const p = (plantsQuery.data ?? []).find(x => x.id === pid); return p ? plantDisplayName(p) : null; },
    inGrow: d => d.grow_id === id || (d.plant_id != null && growPlantIds.has(d.plant_id)),
  });

  const grow = growQuery.data;
  // Item 36: sem leitura de temperatura, o mostrador do cartão "Ambiente" traz a de fora (com Hub, ele não aparece).
  const tempReading = environmentMeasurement(grow?.env, "temperature").value;
  const weather = useWeather(id, !sensorData.screen?.hub && wantsLocalClimate(grow, tempReading)).data;
  const climate = localClimate(grow, tempReading, weather);
  const plants = plantsQuery.data ?? [];
  // Item 35: as metas seguem a fase da maioria; só há o que avisar com duas plantas ou mais.
  const mixNote = phaseMixLine(useIdealRanges(id, plants.length > 1 && grow?.status !== "abandoned").data);
  const active = (grows.data ?? []).filter(g => g.status === "active");

  // O servidor responde com o ambiente; sem o valor enviado, não foi gravado (backend sem o campo): é erro, nunca "REGISTRADO".
  const saveExhaustPower = async (pct: number) => {
    const saved = await api<GrowResponse>(`/grows/${id}`, { method: "PATCH", body: { exhaust_power_pct: pct } });
    if (saved.exhaust_power_pct !== pct) throw new Error("exhaust_power_pct not stored");
    await client.invalidateQueries({ queryKey: ["grows"] });
  };

  if (growQuery.isPending) return <Spinner />;
  if (growQuery.isError || !grow) {
    return <div className="flex max-w-[600px] flex-col gap-4"><BackLink fallback={routes.grows()} /><Button secondary label="Não foi possível carregar o ambiente. Tentar novamente" onClick={() => void growQuery.refetch()} /></div>;
  }

  const form = (kind: EquipmentKind) => routes.growEquipmentForm(grow.id, kind);
  // Sensores (Figma 28 · SN4/W11p): com Hub, o bloco "Sensores" toma o lugar do cartão "Ambiente".
  const sensorScreen = sensorData.screen;
  const withHub = !!sensorScreen?.hub;
  // Relé de cada equipamento (SN7b): a linha entra no topo do bloco, só quando a API de relés responde.
  const lightFacts = scheduleFacts(grow, minute);
  const relayLine = (kind: EquipKind, key: string, plural = false) => {
    const r = relayKit.relays.available && relayKit.hub ? relayKit.relayFor(kind, key) : null;
    if (!r || !relayKit.hub) return null;
    return (
      <div className="flex items-start gap-3">
        <RelayControl hubId={relayKit.hub.id} relay={r} online={relayKit.online} plural={plural} subject={SUBJECT[kind]}
          nextOn={kind === "light" ? lightFacts.nextOn : null} />
        <Link href={routes.growRelays(grow.id) ?? "#"} className="font-label ml-auto min-h-8 text-right text-[13px] leading-4 text-display uppercase hover:underline">{MODE_LINE[shownMode(r)]} ›</Link>
      </div>
    );
  };
  const temperature = environmentMeasurement(grow.env, "temperature");
  const light = environmentMeasurement(grow.env, "light");
  const withExhaust = hasExhaust(grow.exhaust_type);
  const schedule = scheduleFromGrow(grow);
  const fanList = fans(grow);
  const archived = grow.status === "abandoned";
  const scheduleTag = schedule.incomplete ? null : schedule.light == null ? null
    : schedule.light >= 1440 ? "PROGRAMAÇÃO · 24/0"
    : schedule.onAt == null ? `PROGRAMAÇÃO · ${photoperiodText(schedule.light)}`
    : `PROGRAMAÇÃO · ${formatClock(schedule.onAt)} → ${formatClock(offMinute(schedule.onAt, schedule.light))}`;
  const progress = dialProgress(schedule.onAt, schedule.light, minute);
  const lightNow = progress.kind === "full" ? { lit: true, text: "Luz acesa · o dia todo" } : progress.kind === "cycle" ? (progress.lit ? { lit: true, text: `Luz acesa · faltam ${durationLabel(progress.remaining)}` } : { lit: false, text: `Luz apagada · liga às ${formatClock(progress.on)}` }) : null;

  // Item 24 (W5p): "Precisa de atenção" no topo, um cartão por bloco, as peças do painel.
  const humidity = environmentMeasurement(grow.env, "humidity"), vpd = environmentMeasurement(grow.env, "vpd");
  const ids = new Set(plants.map(p => p.id));
  const attention = attentionItems({
    growId: grow.id, growName: grow.name, temperature, humidity, targetTemp: grow.target_temp_c, targetRh: grow.target_humidity_rh,
    alerts: (alerts.data?.alerts ?? []).filter(a => ids.has(a.plant_id)),
    lastWatering: Object.fromEntries(plants.map(p => [p.id, summaries.data?.[p.id]?.last_watering_at])),
  });
  const first = attention.items[0];
  const out = (key: string) => { const it = attention.items.find(i => i.key === key); return it ? (/ abaixo /.test(it.title) ? "abaixo" : "acima") : null; };
  const tOut = out("range-temperature"), hOut = out("range-humidity");
  const dims = grow.tent_width_cm != null && grow.tent_depth_cm != null && grow.tent_height_cm != null ? `${grow.tent_width_cm}×${grow.tent_depth_cm}×${grow.tent_height_cm}` : null;
  const phaseNames = [...new Set(plants.map(p => PHASE_TAG[p.current_phase]).filter(Boolean))];
  const pots = grow.pot_count ?? 0;
  const facts = [
    grow.days_running != null ? `Há ${grow.days_running} ${grow.days_running === 1 ? "dia" : "dias"}` : null,
    [plantCount(plants.length), pots ? `${pots} ${pots === 1 ? "vaso" : "vasos"}` : null].filter(Boolean).join(" · "),
    phaseNames.length ? phaseNames.join(" e ") : null,
  ].filter((x): x is string => !!x);

  // Item 30 · lote 2 (W34 2504:1108): todos os cartões com o título e o slot padrão, rodapé de 2 botões e mostradores M.
  // Os controladores (PPFD com o dial, o knob da exaustão, os ventiladores) mantêm o desenho; só a moldura muda.
  const attentionCard = first && (
    <LgCard label="Precisa de atenção" className="!h-auto">
      <StdTitle right={<Tag>{attention.total} {attention.total === 1 ? "item" : "itens"}</Tag>}>Precisa de atenção</StdTitle>
      <Tag tone="out">{first.tag === "AMBIENTE" ? first.title.replace(` da ${grow.name}`, "") : first.tag}</Tag>
      <p className="type-text text-text">{first.title}. {first.meta}.</p>
      {attention.items.slice(1).map(i => <p key={i.key} className="type-text text-text-secondary">· {i.title} — {i.meta}</p>)}
      <CardFooter>
        <LgButton kind="secondary" label="Histórico" href={routes.growHistory(grow.id)} />
        <LgButton label="Bobby" href={routes.bobbyDraft(`${first.title}. O que você recomenda?`, first.target.kind === "grow" ? { grow_id: grow.id } : { plant_id: first.target.id })} />
      </CardFooter>
    </LgCard>
  );
  const target = (value: number | null | undefined, unit: "°" | "%") => value != null ? `Alvo ${Math.round(value)}${unit}` : "Sem alvo";
  const vpdMarker = readingMarker(vpd, null);
  const tempMarker = readingMarker(temperature, null);
  const envCard = (
    <LgCard label="Ambiente" className="!h-auto">
      <StdTitle right={<TitleAction href={routes.growEdit(grow.id)}>Editar alvos</TitleAction>}>Ambiente</StdTitle>
      <GaugeRow>
        {climate ? <GaugeM label="Temperatura" value={climate.value} unit="°" caption={climate.caption} spoken={climate.spoken} />
          : <GaugeM label="Temperatura" value={temperature.value == null ? null : Math.round(temperature.value)} unit="°" caption={target(grow.target_temp_c, "°")} tone={tOut ? "out" : "plain"} />}
        <GaugeM label="Umidade" value={humidity.value == null ? null : Math.round(humidity.value)} unit="%" caption={target(grow.target_humidity_rh, "%")} tone={hOut && !tOut ? "out" : "plain"} />
        {grow.grow_type !== "outdoor" && <GaugeM label="VPD · kPa" value={vpd.value} decimals={1} caption={vpd.value == null ? "Sem leitura" : vpd.source === "sensor" ? "Sensor" : vpdMarker.text} />}
      </GaugeRow>
      {climate?.noPlace && <NoPlaceLine onSetPlace={() => setPlaceMode("place")} />}
      {temperature.value != null ? <Tag>{tempMarker.text}</Tag> : humidity.value != null && <Tag>Umidade: {readingMarker(humidity, null).text}</Tag>}
      {mixNote && <p className="type-text text-text">{mixNote}</p>}
      <CardFooter>
        <LgButton kind="secondary" label="Histórico" href={routes.growHistory(grow.id)} />
        {!archived && <LgButton label="Registrar" href={routes.growReading(grow.id)} />}
      </CardFooter>
    </LgCard>
  );
  const plantsCard = (
    <LgCard label="Plantas neste ambiente" className="!h-auto">
      <StdTitle right={<Tag>{plants.length}</Tag>}>Plantas neste ambiente</StdTitle>
      <ul className="-mt-1 flex flex-col">
        {plants.map(plant => {
          const s = summaries.data?.[plant.id] as (typeof summaries.data extends Record<string, infer T> | undefined ? T : never) & SummaryV3 | undefined;
          const fromBackend = backendNextAction(s);
          const local = fromBackend === undefined ? nextAction(plant.id, attention.items, s?.last_watering_at) : null;
          const next = fromBackend ? nextMarker(fromBackend, s?.last_watering_at) : local ? nextMarker({ text: local.text, watering: local.tag === "REGA" }, s?.last_watering_at) : null;
          const day = s?.phase_day ?? phaseDay(plant);
          return (
            <li key={plant.id} className="border-b border-stroke last:border-b-0">
              <Link href={routes.plant(plant.id) ?? "#"} className="-mx-1 flex min-h-16 items-center gap-3 rounded-md px-1 py-3 hover:bg-surface-high">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="type-strong truncate text-text-primary">{plantDisplayName(plant)}</span>
                  <span className="flex flex-wrap gap-1.5">
                    <Tag>{(PHASE_TAG[plant.current_phase] ?? "Fase não informada") + (day ? ` · dia ${day}` : "")}</Tag>
                    {next && <Tag tone="action">{next}</Tag>}
                  </span>
                </span>
                <span aria-hidden className="type-label text-display">›</span>
              </Link>
            </li>
          );
        })}
        {routes.newPlant(grow.id) && !archived && (
          <li><Link href={routes.newPlant(grow.id)!} className="-mx-1 flex min-h-12 items-center gap-3 rounded-md px-1 py-3 hover:bg-surface-high">
            <span className="type-strong flex-1 text-text-primary">+ Adicionar planta</span><span aria-hidden className="type-label text-display">›</span>
          </Link></li>
        )}
      </ul>
      {!plants.length && <p className="type-text text-text">Nenhuma planta ativa neste ambiente.</p>}
    </LgCard>
  );
  const lightCard = (
    <LgCard label="Iluminação" className="!h-auto">
      <StdTitle right={<TitleAction href={form("light")} label="Editar iluminação">Editar</TitleAction>}>Iluminação</StdTitle>
      {relayLine("light", "light")}
      <p className="type-text text-text">{lightDescription(grow) ?? "Luminária não informada"}</p>
      {/* UX 2a: o timer centralizado à direita da régua, sempre na mesma linha; ele encolhe em vez de quebrar. */}
      <div className="@container flex items-center gap-3">
        <PpfdGauge value={null} badge="SEM LEITURA" />
        <div className="flex min-w-0 flex-1 justify-center"><PhotoperiodDial onAt={schedule.onAt} light={schedule.light} lastReading={light} /></div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {lightNow && <Tag tone={lightNow.lit ? "action" : "plain"}>{lightNow.text}</Tag>}
        {/* Programação incompleta ou ausente abre o formulário de Iluminação (Figma 02C J6/J10). */}
        {scheduleTag ? <Tag>{scheduleTag}</Tag>
          : <Link href={form("light")} aria-label={schedule.incomplete ? "Programação incompleta. Completar a programação de luz" : "Sem programação de luz. Cadastrar a programação"}>
            <Tag>{schedule.incomplete ? "Programação incompleta" : "Sem programação"}</Tag>
          </Link>}
        {schedule.light != null && schedule.light < 1440 && <Tag>{durationLabel(schedule.light)} luz · {durationLabel(1440 - schedule.light)} escuro</Tag>}
        <Tag>{light.value == null ? "Estado atual: sem leitura" : `Luz: ${Math.round(light.value)} lux · ${dayMonthTime(light.observed_at, " ") ?? "sem data"}`}</Tag>
      </div>
    </LgCard>
  );
  const linksCard = (
    <LgCard label="Mais" className="!h-auto">
      <StdTitle>Mais</StdTitle>
      <RowList rows={[
        { title: "Histórico do ambiente", body: "Leituras, luz e equipamentos ao longo do tempo.", href: routes.growHistory(grow.id) },
        // Com Hub, o cartão "Ambiente" sai do painel; a leitura manual continua por aqui.
        ...(withHub && !archived ? [{ title: "Registrar leitura", body: "As leituras manuais continuam valendo.", href: routes.growReading(grow.id) ?? "#" }] : []),
        ...(!archived ? [{ title: "Arquivar ambiente", body: "O histórico continua disponível.", href: routes.growEdit(grow.id) }] : []),
      ]} />
    </LgCard>
  );
  const exhaustCard = (
    <LgCard label="Exaustão" className="!h-auto">
      <StdTitle right={<TitleAction href={form("exhaust")} label="Editar exaustão">Editar</TitleAction>}>Exaustão</StdTitle>
      {relayLine("exhaust", "exhaust")}
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-[180px] flex-1 flex-col gap-3">
          <p className="type-text text-text">{exhaustDescription(grow) ?? "Exaustão não informada"}</p>
          {withExhaust && !relayKit.relayFor("exhaust", "exhaust") && <p className="type-text text-text-secondary">Registra o ajuste do seu controlador. O app não liga nem regula o exaustor.</p>}
          <div className="flex flex-col gap-1">
            <Field label="LOCAL:" value={locationLabel(grow.exhaust_location)} />
            <Field label="FILTRO DE AR:" value={carbonFilterLabel(grow.carbon_filter)} />
          </div>
        </div>
        <ExhaustDimmer value={grow.exhaust_power_pct ?? null} updatedAt={grow.exhaust_power_updated_at ?? null} enabled={withExhaust && !archived} onSave={saveExhaustPower} />
      </div>
    </LgCard>
  );
  const fanCard = (
    <LgCard label="Ventilação" className="!h-auto">
      <StdTitle right={<TitleAction href={form("fans")} label="Editar ventilação">Editar</TitleAction>}>Ventilação{fanList.length ? ` · ${fanList.length}` : ""}</StdTitle>
      <div className="flex">
        {(fanList.length ? fanList : [{ title: "Ventilação não informada", location: "NÃO INFORMADO" }]).map((fan, i) => (
          <div key={i} className={`flex min-w-0 flex-1 flex-col gap-2 ${i > 0 ? "border-l border-stroke pl-3" : "pr-3"}`}>
            <span className="flex items-center gap-2"><img src="/figma/fan.svg" alt="" /><span className="type-card-title text-display">Ventilação</span></span>
            {grow.fans?.[i] && relayLine("fan", `fan:${(grow.fans[i] as { id?: string }).id ?? i}`)}
            <p className="type-text text-text">{fan.title}</p>
            <Field label="LOCAL:" value={fan.location} />
          </div>
        ))}
      </div>
    </LgCard>
  );

  // W34: 2 colunas — atenção, ambiente (ou sensores), plantas e "Mais" | iluminação, exaustão, ventilação e equipamento.
  // Celular (A34): a mesma ordem, empilhada.
  return (
    <>
      <div className="flex flex-col gap-2">
        <BackLink fallback={routes.grows()} />
        <PageHeading right={<>
          <Tag>{[growTypeLabel[grow.grow_type] ?? null, dims].filter(Boolean).join(" · ") || "Ambiente"}</Tag>
          {active.length > 1 && <div className="flex w-[200px]"><LgButton kind="secondary" label="Trocar ambiente" onClick={() => setPicker(true)} /></div>}
        </>}>{grow.name}</PageHeading>
        <div className="flex flex-wrap gap-1.5">{archived && <Tag tone="out">Arquivado</Tag>}{facts.map(f => <Tag key={f}>{f}</Tag>)}</div>
      </div>
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-3 lg:gap-6">
          {attentionCard}
          {withHub ? <SensorsBlock grow={grow} screen={sensorScreen!} note={mixNote} /> : <>{envCard}{sensorScreen && <SensorsBlock grow={grow} screen={sensorScreen} />}</>}
          {plantsCard}
          {linksCard}
        </div>
        <div className="flex flex-col gap-3 lg:gap-6">
          {lightCard}{exhaustCard}{fanCard}
          {!archived && <div className="flex"><LgButton kind="secondary" label="Adicionar equipamento" href={routes.growEquipment(grow.id)} /></div>}
          {/* C2 (UX 26b): indicação de equipamento que falta, só com o bloco ligado no Admin e com motivo nos dados. */}
          {!archived && <GrowShopBlock growId={grow.id} />}
        </div>
      </div>

      <GrowPlaceFlow growId={grow.id} growName={grow.name} mode={placeMode} onClose={() => setPlaceMode(null)} />
      <GrowPicker open={picker} onClose={() => setPicker(false)} current={grow.id} title="Trocar ambiente" subtitle="A escolha também vale para o Início."
        onPick={next => { select(next); setPicker(false); router.push(routes.growPanel(next)!); }}
        grows={active.map(g => ({ id: g.id, name: g.name, line: growChoiceLine(g, environmentMeasurement(g.env, "temperature").value, environmentMeasurement(g.env, "humidity").value) }))} />
    </>
  );
}
