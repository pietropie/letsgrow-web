/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { ReactNode } from "react";
import { DAY, dialProgress, lightNow } from "@/shared/lib/lightSchedule";
import { formatMeasurementValue } from "@/shared/lib/measurements";

/**
 * Início 2026 (Figma H1–H9, desktop W1–W5): os blocos da tela. Portados de
 * letsgrow-mobile/components/home/HomeBlocks.tsx, com as mesmas medidas e textos. Mudou lá, mude aqui.
 */

/** Cartão do Início: elevated, borda 0,5, raio 16, 12/14/14. */
export function HomeCard({ children, tone, className = "" }: { children: ReactNode; tone?: "bobby"; className?: string }) {
  return <section className={`flex flex-col rounded-2xl border-[0.5px] border-stroke px-[14px] pt-3 pb-[14px] ${tone === "bobby" ? "bg-surface-bobby" : "bg-surface"} ${className}`}>{children}</section>;
}

export function CardHeader({ title, right }: { title: string; right?: ReactNode }) {
  return <div className="flex items-center gap-2"><h2 className="font-label flex-1 text-base leading-5 text-display">{title}</h2>{right}</div>;
}

type TagTone = "alert" | "calm" | "night" | "plain";
const TAG_BG: Record<TagTone, string> = { alert: "bg-state-alert", calm: "bg-source-highlight", night: "bg-state-night", plain: "bg-bg" };
export function Tag({ label, tone }: { label: string; tone: TagTone }) {
  return <span className={`font-label self-start px-1.5 py-0.5 text-[13px] leading-4 text-display ${TAG_BG[tone]}`}>{label}</span>;
}

const linkCls = "text-sm leading-[18px] font-semibold text-primary hover:underline cursor-pointer";
/** Link ou botão de texto; sem destino nem ação, não aparece. */
export function TextAction({ label, href, onClick }: { label: string; href?: string | null; onClick?: () => void }) {
  if (href) return <Link href={href} className={linkCls}>{label}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={linkCls}>{label}</button>;
  return null;
}

/** Mostrador de segmentos (components/data/SegmentedDisplay do mobile). */
const DIGIT_SIZE = {
  large: "min-w-10 py-2 text-[40px] leading-8",
  small: "min-w-7 py-1 text-[22px] leading-7",
  // Grande quando o contêiner (@container) tem 18,5 rem ou mais; abaixo disso, pequeno, para dois mostradores caberem lado a lado.
  auto: "min-w-7 py-1 text-[22px] leading-7 @[18.5rem]:min-w-10 @[18.5rem]:py-2 @[18.5rem]:text-[40px] @[18.5rem]:leading-8",
};

export function SegmentedDisplay({ value, unit, size = "large", label, spoken: said }: { value?: number | null; unit: string; size?: "large" | "small" | "auto"; label?: string; spoken?: string }) {
  const formatted = formatMeasurementValue(value);
  const spoken = said ?? `${label ? `${label}: ` : ""}${formatted === "—" ? "não informado" : `${formatted} ${unit}`}`;
  return (
    <span role="img" aria-label={spoken} className="inline-flex max-w-full gap-0.5 self-start rounded-[10px] border border-display p-0.5">
      {[...formatted, unit].filter(Boolean).map((digit, i) => (
        <span key={i} className={`flex items-center justify-center rounded-lg bg-display px-1 font-black text-surface tabular-nums ${DIGIT_SIZE[size]}`}>{digit}</span>
      ))}
    </span>
  );
}

/** H1 "Olá, Pietro · Ter, 27 de outubro" e o chip do ambiente quando há mais de um (W1: Bold 28 no desktop). */
export function HomeGreeting({ name, date, grow, onPickGrow, tag }: { name: string | null; date: string; grow?: string | null; onPickGrow?: () => void; tag?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <div className="min-w-0 flex-1">
        {/* Item 29 (T3c): o nome corta com "…" numa linha só; a tag do plano nunca quebra nem encolhe. */}
        {/* Item 30 (W30): H1 em Share Tech 28 e a data como rótulo (Share Tech 12, caixa alta), 4 abaixo. */}
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="type-h1 min-w-0 truncate text-display">{name ? `Olá, ${name}` : "Olá"}</h1>
          {tag}
        </div>
        <p className="type-label mt-1 text-text-secondary">{date}</p>
      </div>
      {!!grow && onPickGrow && (
        <button type="button" onClick={onPickGrow} aria-label={`Ambiente: ${grow}. Trocar`}
          className="flex min-h-9 max-w-40 items-center gap-1.5 rounded-full border border-stroke bg-surface pr-2.5 pl-3 hover:border-input-border cursor-pointer">
          <span className="truncate text-sm leading-[18px] font-semibold text-text-primary">{grow}</span>
          <img src="/figma/chip-chevron.svg" alt="" />
        </button>
      )}
    </div>
  );
}

/** Miniatura do timer de luz do painel (52 px) com o progresso 2c: luz que passou, luz que falta, agora. */
export function MiniLightDial({ onAt, light, minute }: { onAt: number | null; light: number | null; minute: number }) {
  const progress = dialProgress(onAt, light, minute), now = lightNow(onAt, light, minute);
  const c = 26, r = 20;
  const point = (m: number) => { const a = (m / DAY) * 2 * Math.PI - Math.PI / 2; return [c + r * Math.cos(a), c + r * Math.sin(a)]; };
  const arc = (from: number, length: number) => { const [x1, y1] = point(from), [x2, y2] = point(from + length); return `M${x1} ${y1} A${r} ${r} 0 ${length > DAY / 2 ? 1 : 0} 1 ${x2} ${y2}`; };
  const [nx, ny] = point(progress.kind === "none" ? 0 : progress.now);
  const center = now === "on" ? "var(--color-state-alert)" : now === "off" ? "var(--color-state-night)" : "var(--color-stroke-soft)";
  const display = "var(--color-display)";
  return (
    <svg width={52} height={52} aria-hidden className="shrink-0">
      <circle cx={c} cy={c} r={25} stroke={display} strokeWidth={1} fill="none" />
      {progress.kind === "cycle" && progress.remaining > 0 && <path d={arc(progress.on + progress.elapsed, progress.remaining)} stroke="var(--color-stroke-soft)" strokeWidth={6} strokeLinecap="round" fill="none" />}
      {progress.kind === "cycle" && progress.elapsed > 0 && <path d={arc(progress.on, progress.elapsed)} stroke={display} strokeWidth={6} fill="none" />}
      {progress.kind === "full" && <circle cx={c} cy={c} r={r} stroke={display} strokeWidth={6} fill="none" />}
      {progress.kind !== "none" && <circle cx={nx} cy={ny} r={4} fill="var(--color-surface)" stroke={display} strokeWidth={1.5} />}
      <circle cx={c} cy={c} r={11} fill={center} stroke={display} strokeWidth={1} />
    </svg>
  );
}

export type Indicator = { value: number | null; unit: "°" | "%"; caption: string };
const tileLabel = "font-label text-[13px] leading-4 text-text-secondary";
const tileCaption = "text-xs leading-4 text-text-secondary";

/** "AMBIENTE · SALA": temperatura, umidade, VPD e luz em grade, e o exaustor. W1: três por linha no desktop. */
export function EnvironmentMini(p: {
  growName: string; panelHref: string | null;
  temperature: Indicator; humidity: Indicator;
  vpd: { text: string; caption: string };
  light: { header: string; state: string; sub: string; caption: string; onAt: number | null; minutes: number | null; minute: number };
  exhaust: { value: string; caption: string } | null;
}) {
  const tile = (name: string, body: ReactNode, caption: string) => (
    <div className="flex min-w-[140px] flex-1 basis-[47%] flex-col gap-1 rounded-xl border-[0.5px] border-stroke px-2.5 py-2 lg:basis-[30%]" aria-label={`${name}: ${caption}`} role="group">
      <p className={tileLabel}>{name}</p>{body}<p className={`mt-auto ${tileCaption}`}>{caption}</p>
    </div>
  );
  return (
    <HomeCard className="gap-2.5">
      <CardHeader title={`AMBIENTE · ${p.growName.toUpperCase()}`} right={<TextAction label="Abrir painel" href={p.panelHref} />} />
      <div className="flex flex-1 flex-wrap gap-2">
        {tile("TEMPERATURA", <SegmentedDisplay size="small" unit="°" value={p.temperature.value} label="Temperatura" />, p.temperature.caption)}
        {tile("UMIDADE", <SegmentedDisplay size="small" unit="%" value={p.humidity.value} label="Umidade" />, p.humidity.caption)}
        {tile("VPD", <p className="text-2xl leading-[30px] font-bold text-text-primary">{p.vpd.text}</p>, p.vpd.caption)}
        {tile(p.light.header, (
          <div className="flex items-center gap-2">
            <MiniLightDial onAt={p.light.onAt} light={p.light.minutes} minute={p.light.minute} />
            <div><p className="text-sm leading-[18px] font-semibold text-text-primary">{p.light.state}</p>{!!p.light.sub && <p className={tileCaption}>{p.light.sub}</p>}</div>
          </div>
        ), p.light.caption)}
      </div>
      {!!p.exhaust && <div className="flex items-center gap-1.5"><p className={tileLabel}>EXAUSTOR</p><p className="text-sm leading-[18px] font-semibold text-text-primary">{p.exhaust.value}</p><p className={tileCaption}>· {p.exhaust.caption}</p></div>}
    </HomeCard>
  );
}

/** Cartão de planta de 204: foto 48, ícone da fase, nome, "Vegetativo · dia 22" e o último registro. */
export function HomePlantCard({ name, photo, phase, phaseLine, last, href }: { name: string; photo: string; phase: { icon: string; label: string } | null; phaseLine: string; last: string | null; href: string | null }) {
  const body = (
    <>
      <span className="flex items-center gap-2">
        <img src={photo} alt="" width={48} height={48} className="h-12 w-12 rounded-[10px] object-contain" />
        {phase && <span className="flex flex-col items-center" aria-hidden><img src={phase.icon} alt="" width={21} height={27} /><span className="text-[7.5px] leading-[9px] text-display">{phase.label}</span></span>}
      </span>
      <span className="font-label truncate text-lg leading-[22px] text-display">{name}</span>
      <span className="truncate text-sm leading-[18px] font-semibold text-text-primary">{phaseLine}</span>
      {!!last && <span className="truncate text-[13px] leading-4 text-text-secondary">{last}</span>}
    </>
  );
  const cls = "flex w-[204px] shrink-0 snap-start flex-col gap-1.5 rounded-2xl border-[0.5px] border-stroke bg-surface px-[14px] pt-3 pb-[14px]";
  return href
    ? <Link href={href} aria-label={[name, phaseLine, last].filter(Boolean).join(", ")} className={`${cls} hover:border-input-border`}>{body}</Link>
    : <div className={cls}>{body}</div>;
}

/** Cabeçalho "SUAS PLANTAS" com "Ver calendário". */
export function SectionHeader({ title, action, href }: { title: string; action?: string; href?: string | null }) {
  return <div className="flex items-center gap-2"><h2 className="font-label flex-1 text-base leading-5 text-display">{title}</h2>{action && <TextAction label={action} href={href} />}</div>;
}

/** "RESUMO DO BOBBY" (resumo diário) em surface/bobby, com "Perguntar ao Bobby" e a linha de uso. */
export function BobbyBrief({ title, body, footer, askHref }: { title: string; body?: string | null; footer: string; askHref: string | null }) {
  return (
    <HomeCard tone="bobby" className="gap-2">
      <div className="flex items-center gap-2.5">
        <img src="/figma/bobby-calm.png" alt="" width={30} height={40} className="h-10 w-[30.24px] object-cover" />
        <div className="flex-1">
          <h2 className="font-label text-sm leading-[18px] text-display">RESUMO DO BOBBY</h2>
          <p className="text-[15px] leading-5 font-semibold text-text-primary">{title}</p>
          {!!body && <p className="text-sm leading-5 text-text-primary">{body}</p>}
        </div>
      </div>
      {askHref && <Link href={askHref} className="flex min-h-11 items-center justify-center rounded-[10px] bg-primary text-[15px] font-semibold text-surface hover:bg-primary-dark">Perguntar ao Bobby</Link>}
      {!!footer && <p className="text-xs leading-4 text-text-secondary">{footer}</p>}
    </HomeCard>
  );
}

/** H6: esqueletos com a forma dos cartões; a saudação aparece na hora. */
export function SkeletonCard({ tall = false }: { tall?: boolean }) {
  return (
    <div role="status" aria-label="Carregando" className="flex flex-col gap-2.5 rounded-2xl border-[0.5px] border-stroke bg-surface px-[14px] pt-3 pb-[14px]">
      <div className="h-3.5 w-[45%] animate-pulse rounded-full bg-bg" />
      <div className={`animate-pulse rounded-[10px] bg-bg ${tall ? "h-[120px]" : "h-[60px]"}`} />
      <div className="h-3.5 w-[70%] animate-pulse rounded-full bg-bg" />
    </div>
  );
}
