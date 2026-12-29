"use client";

import { useQueries } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { HomeGreeting, SkeletonCard } from "@/components/home/blocks";
import { AttentionCardStd, BobbyCardStd, ClimateCardStd, EnvCard, PlantCard } from "@/components/home/home-cards";
import { BobbyPanel, EmptyPlantsPanel } from "@/components/home/panel-home";
import { CardTitle, LgCard, TitleAction } from "@/components/lg";
import { BobbyCreditsCard } from "@/components/credits";
import { useCreditBalance, useCreditEstimates } from "@/lib/bobby";
import { homeBobby, taskEstimate } from "@/lib/credits";
import { PlanTag } from "@/components/home/plan-tag";
import { GrowPicker, GrowPlaceFlow, type PlaceMode } from "@/components/home/place-flow";
import { InstallBanner } from "@/components/install-banner";
import { useUsage } from "@/lib/usage-client";
import { Button, ButtonLink, Notice, PageSubtitle, PageTitle } from "@/components/ui";
import { useBillingCatalog, useCreditPackages, usePlanConfigs } from "@/lib/account";
import { conversationsLine, exhaustedNotice, homeSuggestions, planBandView, type BriefSuggestion, type SummaryV3 } from "@/lib/home-v3";
import { planTagView } from "@/lib/plan-tag";
import { normalizePlan } from "@/lib/plans";
import { withPhaseLines, type BobbyUpdates } from "@/lib/bobby-updates";
import { localClimate } from "@/lib/local-climate";
import { growPanelProps, plantPanelProps } from "@/lib/panel-props";
import { useRecommendation } from "@/lib/recommendation-client";
import { ApiError, api } from "@/lib/api";
import { useActivePlants, useBobAlerts, useDailyBrief, useGrow, useGrows, useMinuteOfDay, usePlantSummaries, useRememberedGrow, useWeather } from "@/lib/hooks";
import { routes } from "@/lib/routes";
import { useMe } from "@/lib/session-client";
import { phases } from "@/shared/constants/theme";
import { attentionItems, greetingDate, growChoiceLine, outdoorLine, pickGrow, stamp, weatherCard, whole, type AttentionItem } from "@/shared/lib/homeClimate";
import { environmentMeasurement } from "@/shared/lib/measurements";
import { phaseDay } from "@/shared/lib/phaseDay";
import { plantDisplayName } from "@/shared/lib/plantIdentity";

const noSubscribe = () => () => {};


type DiaryPhotoEntry = { id: string; event_date: string; photo_urls: string[] };

/**
 * Início v3 (UX item 20; Figma N1–N4, faixa F1–F6, desktop W30 2407:21595), sobre o Início 2026 (H1–H9, W1–W5).
 * Item 29: o plano é a tag ao lado do "Olá" (o cartão "Seu plano" ficou só na Conta).
 * Celular: saudação, Precisa de atenção, plantas, Bobby, clima e ambiente. A partir de 768: a faixa do plano
 * larga; plantas em grade de 2 e atenção à esquerda, o Bobby à direita; clima e ambiente embaixo, lado a lado.
 * O plano e a oferta vêm de GET /billing/recommendation; o aviso de uso não entra mais em "Precisa de atenção".
 */
export default function HomePage() {
  const me = useMe();
  const usageMeter = useUsage();
  const usage = usageMeter.status === "ok" ? usageMeter.usage : null;
  const recommendation = useRecommendation();
  const rec = recommendation.status === "ok" ? recommendation.rec : null;
  const planConfigs = usePlanConfigs();
  // Item 33: com créditos ligados, o cartão do Bobby mostra o saldo (CR·W1).
  const balance = useCreditBalance().data;
  const estimates = useCreditEstimates(!!balance?.enabled).data;
  const catalog = useBillingCatalog(), packages = useCreditPackages();
  const chatCost = taskEstimate(estimates, "chat_message");
  const creditView = balance?.enabled && chatCost ? homeBobby(balance.available, chatCost, balance.renews_at, !!usage?.near_limit || !!usage?.exhausted) : null;
  const grows = useGrows();
  const alerts = useBobAlerts();
  const plants = useActivePlants();
  const summaries = usePlantSummaries();
  const brief = useDailyBrief();
  const [remembered, select] = useRememberedGrow();
  const activeGrows = (grows.data ?? []).filter(g => g.status === "active");
  const grow = pickGrow(activeGrows, remembered);
  const detail = useGrow(grow?.id).data;
  const minute = useMinuteOfDay();
  const today = useSyncExternalStore(noSubscribe, () => greetingDate(), () => "");
  const [picker, setPicker] = useState(false);
  const [placeMode, setPlaceMode] = useState<PlaceMode>(null);
  const growPlants = (plants.data ?? []).filter(p => p.grow_id === grow?.id);
  const summaryOf = (id: string) => summaries.data?.[id] as (SummaryV3 & NonNullable<typeof summaries.data>[string]) | undefined;
  // Foto do cartão: `cover_image_url` do backend (a mais recente; sem foto, a genética). Enquanto o backend não manda o
  // campo, a mais recente do diário (mesma consulta da tela de Fotos), e a imagem da genética como reserva.
  const photos = useQueries({
    queries: growPlants.map(p => ({
      enabled: summaries.isSuccess && !(summaryOf(p.id) && "cover_image_url" in summaryOf(p.id)!),
      queryKey: ["diary", { plant_id: p.id, photos: true }],
      queryFn: () => api<DiaryPhotoEntry[]>(`/diary?plant_id=${p.id}&limit=100&include_archived=true`).then(list => list.filter(e => e.photo_urls?.length)),
      staleTime: 5 * 60_000,
    })),
  });

  // Uma leitura nova de dentro pede de novo ao servidor (a previsão fica em cache lá).
  const weather = useWeather(grow?.id);

  const name = me.data?.full_name?.trim().split(/\s+/)[0] ?? null;

  // Item 29: o cartão "Seu plano" saiu do Início (fica na Conta); no lugar, a tag ao lado do "Olá" com os mesmos números
  // (recomendação e GET /usage). Só com tudo carregado; nada inventado enquanto isso. A oferta de plano não entra.
  const labelOf = (key: string | null | undefined) => key ? planConfigs.data?.find(p => p.plan_key === normalizePlan(key))?.label ?? null : null;
  const planName = rec ? labelOf(rec.current_plan) : null;
  const band = rec && planName ? planBandView(rec, usage, labelOf(rec.plan_key)) : null;
  const planTag = band && planName ? <PlanTag view={planTagView(planName, normalizePlan(rec!.current_plan), band)} usageHref={routes.credits()} /> : null;
  const greeting = <HomeGreeting name={name} date={today} grow={activeGrows.length > 1 ? grow?.name : null} onPickGrow={() => setPicker(true)} tag={planTag} />;
  const left = conversationsLine(usage);

  // N4 (Figma 2406:21946) — nada cadastrado ainda: conhecer sem pressão.
  if (!grows.isPending && !grows.isError && !activeGrows.length && plants.isSuccess && !plants.data.length) {
    return (
      <div className="flex max-w-[600px] flex-col gap-4">
        <div><div className="flex min-w-0 items-center gap-2.5"><PageTitle>No seu tempo.</PageTitle>{planTag}</div><PageSubtitle>Você ainda não precisa cadastrar nada.</PageSubtitle></div>
        <EmptyPlantsPanel plansHref={rec?.plan_key ? routes.plans() : null} addHref={routes.newGrow()!} />
        <BobbyPanel title="Olá, eu sou o Bobby" body="Posso explicar como o LetsGrow funciona e quais informações você controla."
          marker="Atalhos para a ajuda · não gastam conversas" suggestionsTitle="Para começar"
          suggestions={[
            { key: "help", label: "Como funciona o acompanhamento?", href: routes.help() },
            { key: "data", label: "Quem pode ver meus dados?", href: routes.beforeSharing() },
            { key: "plan", label: "O que é incluído no meu plano?", href: routes.creditHelp() },
          ]}
          exhausted={null} inputHref={routes.bobby()!} footer={null}
          meter={usage?.queries && usage.queries.total != null && usage.mode !== "unlimited" ? { used: usage.queries.used, total: usage.queries.total, text: left?.text ?? "" } : null} />
        <InstallBanner />
      </div>
    );
  }
  // H6: a saudação na hora, esqueletos no resto.
  if (grows.isPending) {
    return (
      <>
        {greeting}
        <div className="grid gap-[14px] md:grid-cols-2 md:gap-6"><div className="flex flex-col gap-[14px] md:gap-5"><SkeletonCard tall /><SkeletonCard /></div><div className="flex flex-col gap-[14px] md:gap-5"><SkeletonCard tall /><SkeletonCard /></div></div>
      </>
    );
  }
  if (grows.isError || !grow) {
    return (
      <div className="flex max-w-[600px] flex-col gap-[14px]">
        {greeting}
        {grows.isError
          ? <Button secondary label="Tentar carregar ambientes novamente" onClick={() => void grows.refetch()} />
          : <><Notice title="Seu primeiro ambiente" body="Você pode começar com um espaço simples e completar depois." /><ButtonLink secondary label="Adicionar ambiente" href={routes.newGrow()!} /></>}
      </div>
    );
  }

  const env = detail?.env ?? grow.env;
  const temperature = environmentMeasurement(env, "temperature"), humidity = environmentMeasurement(env, "humidity");
  const outdoor = grow.grow_type === "outdoor";
  const status = weather.error instanceof ApiError ? weather.error.response.status : null;
  const state = weatherCard({ data: weather.data, failed: !!weather.error, status });
  const w = weather.data;
  const tip = !outdoor && w?.weather_tip ? w.weather_tip : null;
  const place = grow.location_label ?? detail?.location_label ?? (state === "ok" ? "Local do ambiente" : null);

  const plantIds = new Set(growPlants.map(p => p.id));
  const lastWatering = Object.fromEntries(growPlants.map(p => [p.id, summaries.data?.[p.id]?.last_watering_at]));
  // Item 20: o aviso de uso do Bobby fica só na faixa do plano.
  const attention = attentionItems({
    growId: grow.id, growName: grow.name, temperature, humidity, targetTemp: detail?.target_temp_c, targetRh: detail?.target_humidity_rh,
    alerts: (alerts.data?.alerts ?? []).filter(a => plantIds.has(a.plant_id)), lastWatering,
  });
  const attentionHref = (item: AttentionItem) =>
    item.target.kind === "grow" ? routes.growPanel(item.target.id) : item.target.kind === "diary" ? routes.plantDiary(item.target.id)
      : item.target.kind === "usage" ? routes.credits() : routes.bobbyObservation(item.target.id);


  // Item 35: o pedido de fase é uma linha só no cartão; quem responde é a ficha.
  const attentionCard = withPhaseLines(attention.items, attention.total, growPlants.map(p => ({ id: p.id, name: plantDisplayName(p), proposal: (summaryOf(p.id) as BobbyUpdates | undefined)?.phase_proposal })));

  const facts = growPlants.map(p => ({ id: p.id, name: plantDisplayName(p), phaseLabel: phases[p.current_phase]?.label ?? null, day: summaryOf(p.id)?.phase_day ?? phaseDay(p) ?? null, lastWatering: lastWatering[p.id] }));
  // Sugestões: `suggestions[]` do daily-brief (regras do backend, não gastam conversa; lista vazia esconde o bloco).
  // Enquanto o backend não manda o campo, o cliente monta com os itens de atenção e a fase.
  const fromBrief = (brief.data as { suggestions?: BriefSuggestion[] } | undefined)?.suggestions;
  const suggestions = fromBrief
    ? fromBrief.slice(0, 3).map((s, i) => ({ key: `s${i}`, label: s.label, href: routes.bobbyDraft(s.prompt || s.label, { plant_id: s.plant_id, grow_id: s.plant_id ? null : s.grow_id }) }))
    : homeSuggestions({ items: attention.items, plants: facts, growId: grow.id, growName: grow.name })
      .map(s => ({ ...s, href: routes.bobbyDraft(s.label, { plant_id: s.plantId, grow_id: s.growId }) }));
  const out = exhaustedNotice(usage);
  const b = brief.data;
  const q = usage?.queries;
  const meter = q && q.total != null && usage?.mode !== "unlimited" ? { used: q.used, total: q.total, text: left?.text ?? "" } : null;

  // Item 30 (W30): os cartões usam as peças de components/lg.tsx.
  const envPanel = <EnvCard {...growPanelProps({ grow: { ...grow, ...(detail ?? {}) }, plantCount: growPlants.length, items: attention.items, minute,
    climate: localClimate({ ...grow, ...(detail ?? {}) }, temperature.value, w) })} onSetPlace={() => setPlaceMode("place")} />;
  const climate = (
    <ClimateCardStd
      state={state} growName={grow.name} outdoor={outdoor}
      placeTag={[place, state === "ok" ? stamp(w?.fetched_at) : null].filter(Boolean).join(" · ") || null}
      weather={w ? { t: whole(w.temperature), rh: whole(w.humidity), condition: w.weather_description, range: outdoorLine(w) || null } : null}
      tip={tip ? tip.title : null}
      onLocate={() => setPlaceMode("locate")} onSearch={() => setPlaceMode("city")}
      onChangePlace={() => setPlaceMode("place")} onRetry={() => void weather.refetch()}
      bobbyHref={tip ? routes.bobbyAsk(tip.cta_prompt || tip.title, { grow_id: grow.id }) : routes.bobbyDraft(`Como o clima lá fora afeta a ${grow.name}?`, { grow_id: grow.id })} />
  );

  // W30 (item 30): linha 1 com planta, ambiente e clima em 3 colunas iguais; linha 2 com a atenção (2 colunas) e o Bobby.
  // Celular (A30): planta, ambiente, clima, atenção e Bobby, nessa ordem. Vão de 24 entre os cartões no desktop, 12 no celular.
  return (
    <>
      {greeting}
      <InstallBanner />
      {/* Colunas pela largura do conteúdo (cartões do W30 têm ~360): 3 colunas a partir de 1120, 2 a partir de 740. */}
      <div className="@container">
      <div className="grid gap-3 @min-[740px]:grid-cols-2 @min-[740px]:gap-6 @min-[1120px]:grid-cols-3">
        {growPlants.length ? growPlants.map((plant, i) => (
          <div key={plant.id} className="grid min-w-0">
            <PlantCard header={{ calendarHref: routes.plantsCalendar(), ...(growPlants.length === 1 ? { title: "Sua planta" }
              : { title: `Suas plantas ${i + 1}/${growPlants.length}`, spoken: `Suas plantas, ${i + 1} de ${growPlants.length}` }) }}
              {...plantPanelProps({ plant, summary: summaryOf(plant.id), growName: grow.name, items: attention.items, hrefOf: attentionHref, diaryPhoto: photos[i]?.data?.[0]?.photo_urls?.[0] })} />
          </div>
        )) : (
          <div className="grid">
            <LgCard label="Suas plantas">
              <CardTitle right={<TitleAction href={routes.plantsCalendar()}>Ver calendário</TitleAction>}>Suas plantas</CardTitle>
              <p className="type-text text-text">Nenhuma planta ativa neste ambiente.</p>
            </LgCard>
          </div>
        )}
        <div className="grid min-w-0">{envPanel}</div>
        <div className="grid min-w-0">{climate}</div>
        {attentionCard.total > 0 && <div className="grid min-w-0 @min-[1120px]:col-span-2"><AttentionCardStd items={attentionCard.items} total={attentionCard.total} hrefOf={i => "plantId" in i ? routes.plantPhaseRequest(i.plantId) : attentionHref(i)} /></div>}
        {creditView && balance ? (
          <div className="grid min-w-0">
            <BobbyCreditsCard available={balance.available} {...creditView} askHref={routes.bobby()!} packs={!!catalog.data?.web_enabled && !!packages.data?.length} />
          </div>
        ) : <div className={`grid min-w-0 @min-[740px]:col-span-2 ${attentionCard.total > 0 ? "@min-[1120px]:col-span-1" : "@min-[1120px]:col-span-3"}`}>
          <BobbyCardStd title={b?.title || "Pergunte sobre o seu cultivo"} body={b?.body} suggestions={suggestions}
            exhausted={out ? { text: `${out.title}. ${out.body}`, plansHref: rec?.plan_key ? routes.plans() : null } : null}
            inputHref={routes.bobby()!} meter={meter} />
        </div>}
      </div>
      </div>

      <GrowPlaceFlow growId={grow.id} growName={grow.name} mode={placeMode} onClose={() => setPlaceMode(null)} />
      <GrowPicker open={picker} onClose={() => setPicker(false)} current={grow.id} onPick={id => { select(id); setPicker(false); }}
        grows={activeGrows.map(g => {
          const e = g.id === grow.id ? env : g.env;
          return { id: g.id, name: g.name, line: growChoiceLine(g, environmentMeasurement(e, "temperature").value, environmentMeasurement(e, "humidity").value) };
        })} />
    </>
  );
}
