/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useState } from "react";
import { SegMeter } from "@/components/panel";
import type { EnvPanel, PlantPanel } from "@/components/home/panel-home";
import { CardFooter, CardTitle, GaugeM, GaugeRow, LgButton, LgCard, SectionLabel, Tag, TextAction, TitleAction, type TagTone } from "@/components/lg";
import type { Suggestion } from "@/lib/home-v3";
import type { AttentionLine } from "@/lib/bobby-updates";
import { routes } from "@/lib/routes";
import { OUTSIDE } from "@/shared/lib/envCard";

/**
 * Início padronizado (UX item 30; web W30 2501:22, app A30 2501:240). Os cartões usam só as peças de components/lg.tsx:
 * título igual em todos (sem bolinha), slot direito com ação "texto ›" ou tag neutra, mostradores M na mesma grade e
 * rodapé com 2 botões do mesmo tamanho presos ao fim. Os dados são os mesmos do Início anterior.
 */

const TONE: Record<string, TagTone> = { plain: "plain", light: "action", out: "out", live: "live" };

/**
 * SUA PLANTA (Início) e o cartão da lista de Plantas (W33): foto sem borda, tags, fase; a próxima ação em amarelo (a única
 * tag colorida) e o último registro. No Início, o título é a posição da planta ("SUAS PLANTAS 1/2"); na lista (`list`), é o
 * nome, e o slot é "CALENDÁRIO ›" da planta. O botão principal é "VER PLANTA →", que abre a ficha (registrar fica lá
 * dentro). Sem nenhum registro ("Muda nova"), o secundário é "FOTO ›" e a tag "FAÇA O PRIMEIRO REGISTRO" abre o registro.
 */
export function PlantCard(p: Parameters<typeof PlantPanel>[0] & { header?: { spoken?: string }; list?: { calendarHref: string | null } }) {
  const name = p.href ? <Link href={p.href} className="hover:underline">{p.name}</Link> : p.name;
  return (
    <LgCard label={`Planta ${p.name}`}>
      {p.list
        ? <CardTitle right={<TitleAction href={p.list.calendarHref} label={`Calendário de ${p.name}`}>Calendário</TitleAction>}>{name}</CardTitle>
        : <CardTitle right={<TitleAction href={p.header?.calendarHref}>Ver calendário</TitleAction>}>
          {p.header?.spoken ? <><span aria-hidden>{p.header.title}</span><span className="sr-only">{p.header.spoken}</span></> : p.header?.title ?? "Sua planta"}
        </CardTitle>}
      <div className="flex gap-3">
        <Link href={p.href ?? "#"} aria-label={`Abrir ${p.name}`} className="relative size-[88px] shrink-0">
          <img src={p.photo.src} alt={p.photo.real ? "" : "Imagem ilustrativa"} className={`size-full rounded-lg ${p.photo.real ? "object-cover" : "object-contain"}`} />
          {!p.photo.real && <span className="absolute bottom-1 left-1"><Tag>Ilustrativa</Tag></span>}
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {!p.list && <h3 className="type-strong truncate text-text-primary">{name}</h3>}
          {!!p.tags.length && <div className="flex flex-wrap gap-1.5">{p.tags.map(t => <Tag key={t}>{t}</Tag>)}</div>}
          <p className="type-label text-display">{p.phaseLine}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {p.noRecords && !p.next ? <>
          {p.recordHref ? <Link href={p.recordHref} className="relative flex hover:opacity-80 after:absolute after:-inset-y-2.5 after:inset-x-0 after:content-['']"><Tag tone="action">Faça o primeiro registro</Tag></Link> : <Tag tone="action">Faça o primeiro registro</Tag>}
          <Tag>Sem registros</Tag>
        </> : <>
          {p.next ? (p.next.href ? <Link href={p.next.href} className="flex hover:opacity-80"><Tag tone="action">{p.next.label}</Tag></Link> : <Tag tone="action">{p.next.label}</Tag>) : <Tag>Nada pendente</Tag>}
          {p.last && <Tag>{p.last}</Tag>}
        </>}
      </div>
      <CardFooter>
        {p.noRecords && p.photoHref ? <LgButton kind="secondary" label="Foto" href={p.photoHref} /> : <LgButton kind="secondary" label="Bobby" href={p.askHref} />}
        <LgButton label="Ver planta" href={p.href} />
      </CardFooter>
    </LgCard>
  );
}

/** Sem leitura e sem local (UX item 36, TF·W4/W5): a linha que abre o painel "Onde fica…?". */
export function NoPlaceLine({ onSetPlace }: { onSetPlace: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="type-text text-text">{OUTSIDE.noPlace}</p>
      <TextAction onClick={onSetPlace}>{OUTSIDE.setPlace}</TextAction>
    </div>
  );
}

/** O AMBIENTE (nome do ambiente): 3 mostradores M, a barra da luz e as contagens. */
export function EnvCard(p: Parameters<typeof EnvPanel>[0] & { noPlace?: boolean; onSetPlace?: () => void }) {
  const gauge = (r: typeof p.temperature) => (
    <GaugeM label={r.label} value={r.value == null ? null : Math.round(r.value)} unit={r.unit} caption={r.marker.text} tone={TONE[r.marker.tone]} spoken={r.spoken} />
  );
  return (
    <LgCard label={`Ambiente ${p.name}`}>
      <CardTitle right={p.spec ? <Tag>{p.spec}</Tag> : undefined}>{p.name}</CardTitle>
      <GaugeRow>
        {gauge(p.temperature)}
        {gauge(p.humidity)}
        {p.vpd && <GaugeM label="VPD · kPa" value={p.vpd.value} decimals={1} caption={p.vpd.marker} />}
      </GaugeRow>
      {p.noPlace && p.onSetPlace && <NoPlaceLine onSetPlace={p.onSetPlace} />}
      {p.light && (
        <div className="flex flex-col gap-1.5">
          <div role="img" aria-label={`Luz: ${p.light.onHours} horas acesa, ${p.light.offHours} apagada`} className="type-label flex h-[18px] overflow-hidden rounded-[2px] text-display">
            <span className="flex items-center bg-state-alert px-1.5" style={{ width: `${(p.light.onHours / 24) * 100}%` }}>Luz · {p.light.onHours}h</span>
            {p.light.offHours > 0 && <span className="flex flex-1 items-center bg-stroke-soft px-1.5">{p.light.offHours}h</span>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Tag>{p.light.marker}</Tag>
            {p.counts && <Tag>{p.counts}</Tag>}
            {p.phases?.map(ph => <Tag key={ph}>{ph}</Tag>)}
          </div>
        </div>
      )}
      {!p.light && (p.counts || !!p.phases?.length) && (
        <div className="flex flex-wrap gap-1.5">{p.counts && <Tag>{p.counts}</Tag>}{p.phases?.map(ph => <Tag key={ph}>{ph}</Tag>)}</div>
      )}
      {p.note && <p className="type-text text-text">{p.note}</p>}
      <CardFooter>
        <LgButton kind="secondary" label="Registrar" href={p.recordHref} />
        <LgButton label="Abrir painel" href={p.panelHref} />
      </CardFooter>
    </LgCard>
  );
}

export type ClimateCardProps = {
  state: "loading" | "ok" | "no_location" | "unavailable" | "not_found";
  growName: string; outdoor: boolean;
  /** Slot direito: o local e a hora do clima ("CAMPINAS-SP · 09:37"); o antigo rodapé "Lá fora: atualizado às…" saiu. */
  placeTag: string | null;
  weather: { t: number; rh: number | null; condition: string; range: string | null } | null;
  tip: string | null;
  onLocate: () => void; onSearch: () => void; onChangePlace: () => void; onRetry: () => void;
  bobbyHref: string | null;
};

/**
 * CLIMA AGORA: só o clima lá fora, em mostradores M; o local e a hora no slot; "TROCAR LOCAL ›" e "BOBBY →" no rodapé.
 * O bloco "DENTRO · <ambiente>" saiu (decisão do usuário): as leituras de dentro ficam no cartão do ambiente.
 */
export function ClimateCardStd(p: ClimateCardProps) {
  const title = p.outdoor ? "Clima agora · no local" : "Clima agora";
  if (p.state === "loading") return <LgCard label="Clima agora"><CardTitle>{title}</CardTitle><p className="type-text text-text-secondary">Carregando…</p></LgCard>;
  if (p.state === "no_location") return (
    <LgCard label="Clima agora">
      <CardTitle>{title}</CardTitle>
      <p className="type-text text-text">Defina onde fica a {p.growName} para ver o clima lá fora e comparar com o ambiente.</p>
      <p className="type-text text-text-secondary">Usamos só a cidade aproximada, uma vez. Não acompanhamos onde você está.</p>
      <CardFooter>
        <LgButton kind="secondary" label="Buscar cidade" onClick={p.onSearch} />
        <LgButton label="Minha localização" onClick={p.onLocate} ariaLabel="Usar minha localização" />
      </CardFooter>
    </LgCard>
  );
  if (p.state !== "ok" || !p.weather) return (
    <LgCard label="Clima agora">
      <CardTitle right={p.placeTag ? <Tag>{p.placeTag}</Tag> : undefined}>{title}</CardTitle>
      <p className="type-strong text-text-primary">Não foi possível obter o clima agora.</p>
      <p className="type-text text-text-secondary">O serviço de clima não respondeu. Tentamos de novo em alguns minutos.</p>
      <CardFooter>
        <LgButton kind="secondary" label="Trocar local" onClick={p.onChangePlace} />
        <LgButton label="Tentar de novo" onClick={p.onRetry} />
      </CardFooter>
    </LgCard>
  );
  const w = p.weather;
  return (
    <LgCard label="Clima agora">
      <CardTitle right={p.placeTag ? <Tag>{p.placeTag}</Tag> : undefined}>{title}</CardTitle>
      <SectionLabel>Lá fora</SectionLabel>
      <GaugeRow>
        <GaugeM label="Temperatura" value={w.t} unit="°" caption={w.range} />
        {w.rh != null && <GaugeM label="Umidade" value={w.rh} unit="%" caption={w.condition} />}
      </GaugeRow>
      {p.tip && <p className="type-text text-text">{p.tip}</p>}
      {/* UX item 37 (AC·W1): a linha inteira abre os Termos em "Fontes de dados"; o nome do serviço não entra no cartão. */}
      <Link href={routes.weatherSources()} className="relative flex items-center justify-between gap-3 hover:underline after:absolute after:-inset-x-1 after:-inset-y-3 after:content-['']">
        <span className="type-text text-text-secondary">Informativo: pode variar no seu local.</span>
        <span className="type-label flex shrink-0 items-center gap-1 text-primary">Detalhes<span aria-hidden>›</span></span>
      </Link>
      <CardFooter>
        <LgButton kind="secondary" label="Trocar local" onClick={p.onChangePlace} />
        <LgButton label="Bobby" href={p.bobbyHref} />
      </CardFooter>
    </LgCard>
  );
}

/** PRECISA DE ATENÇÃO: a contagem numa tag neutra; cada linha com a tag do tipo, o destaque, o texto e "›". */
export function AttentionCardStd<T extends AttentionLine>({ items, total, hrefOf }: { items: T[]; total: number; hrefOf: (i: T) => string | null }) {
  return (
    <LgCard label="Precisa de atenção">
      <CardTitle right={<Tag>{total} {total === 1 ? "item" : "itens"}</Tag>}>Precisa de atenção</CardTitle>
      <ul className="flex flex-col gap-3">
        {items.map(item => {
          const href = hrefOf(item);
          const body = (
            <>
              <Tag>{item.tag}</Tag>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="type-strong text-text-primary">{item.title}</span>
                <span className="type-text text-text-secondary">{item.meta}</span>
              </span>
              {href && <span aria-hidden className="type-label text-display">›</span>}
            </>
          );
          return <li key={item.key}>{href
            ? <Link href={href} className="flex items-start gap-3 rounded hover:bg-surface-high">{body}</Link>
            : <div className="flex items-start gap-3">{body}</div>}</li>;
        })}
      </ul>
    </LgCard>
  );
}

/**
 * BOBBY · ASSISTENTE DE IA (verde do Bobby): o resumo do dia, a entrada e o rodapé "SUGESTÕES ›" (abre as sugestões no
 * próprio cartão) e "PERGUNTAR →". As conversas restantes vão no slot direito. Esgotado: a frase e, com plano que
 * aumente o limite, "VER O PLANO →".
 */
export function BobbyCardStd(p: {
  title: string; body?: string | null;
  suggestions: (Suggestion & { href: string })[];
  exhausted: { text: string; plansHref: string | null } | null;
  inputHref: string; meter: { used: number; total: number; text: string } | null;
}) {
  const [open, setOpen] = useState(false);
  const left = p.meter ? `Restam ${Math.max(0, p.meter.total - p.meter.used)} de ${p.meter.total}` : null;
  return (
    <LgCard tone="bobby" label="Bobby">
      <CardTitle right={left ? <Tag tone={p.exhausted ? "out" : "plain"}>{left}</Tag> : undefined}>Bobby · assistente de IA</CardTitle>
      <p className="type-strong text-text-primary">{p.title}</p>
      {!!p.body && <p className="type-text line-clamp-4 text-text">{p.body}</p>}
      {p.exhausted ? (
        <>
          {p.meter && <SegMeter filled={p.meter.used} total={p.meter.total} />}
          <p className="type-text text-text">{p.exhausted.text}</p>
        </>
      ) : (
        <Link href={p.inputHref} className="type-text flex h-11 items-center gap-2 rounded-lg border border-stroke bg-surface pr-3 pl-3 text-text-secondary hover:bg-surface-high">
          <span className="flex-1">Pergunte ao Bobby…</span><span aria-hidden className="type-label text-display">↑</span>
        </Link>
      )}
      {open && !!p.suggestions.length && (
        <ul id="bobby-suggestions" className="flex flex-col gap-2">
          {p.suggestions.map(s => (
            <li key={s.key}><Link href={s.href} className="type-text flex min-h-11 items-center gap-2 rounded-lg border border-stroke bg-surface px-3 py-2 text-text-primary hover:bg-surface-high">
              <span className="flex-1">{s.label}</span><span aria-hidden>›</span>
            </Link></li>
          ))}
        </ul>
      )}
      <CardFooter>
        {/* Sem sugestões, nenhum botão de enfeite: fica só o principal. */}
        {!!p.suggestions.length && <LgButton kind="secondary" label={open ? "Fechar" : "Sugestões"} onClick={() => setOpen(o => !o)} ariaLabel={open ? "Fechar as sugestões" : "Ver as sugestões"} />}
        {p.exhausted
          ? (p.exhausted.plansHref ? <LgButton label="Ver o plano" href={p.exhausted.plansHref} /> : <LgButton label="Perguntar" disabled />)
          : <LgButton label="Perguntar" href={p.inputHref} />}
      </CardFooter>
    </LgCard>
  );
}
