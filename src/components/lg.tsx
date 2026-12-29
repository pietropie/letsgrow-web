import Link from "next/link";
import type { ReactNode } from "react";

/**
 * UX item 30 · Padrões (Figma 2500:16): uma peça por função. Telas novas e correções usam só estas peças e os 7 estilos
 * de texto (`type-*` em globals.css). Espaço só em 4, 8, 12, 16, 24 e 32. Cartão: padding 16, raio 16, borda 1 LINE;
 * entre título e corpo 12; entre blocos do corpo 12; entre botões 8.
 * Cor: cinza por padrão; amarelo = próxima ação ou luz; rosa = fora da faixa ou no limite; verde-claro = leitura ao vivo
 * de sensor. No máximo uma tag colorida por bloco.
 */

/** Cartão: padding 16, raio 16, borda 1; ocupa a altura da linha da grade, para o rodapé ficar preso ao fim. */
export function LgCard({ children, label, tone, className = "" }: { children: ReactNode; label: string; tone?: "bobby"; className?: string }) {
  return <section aria-label={label} className={`flex h-full min-w-0 flex-col gap-3 rounded-2xl border border-stroke p-4 ${tone === "bobby" ? "bg-surface-bobby" : "bg-surface"} ${className}`}>{children}</section>;
}

/**
 * Título de cartão (2500:32): altura fixa de 36 (com o respiro de 12 e a linha de 1 embaixo), sem bolinha antes, slot à
 * direita centrado. A altura não depende do slot (ação "texto ›", tag ou vazio), para os divisores alinharem lado a lado.
 */
export function CardTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b border-stroke pb-3">
      <h2 className="type-card-title min-w-0 flex-1 truncate text-display">{children}</h2>
      {right && <div className="flex shrink-0 items-center">{right}</div>}
    </div>
  );
}

/** Slot direito · ação (2500:26): "texto ›", navega. A área de toque (36) sobra para fora, sem crescer o título. */
export function TitleAction({ children, href, onClick, label }: { children: ReactNode; href?: string | null; onClick?: () => void; label?: string }) {
  const cls = "type-label relative flex shrink-0 items-center gap-1 whitespace-nowrap text-display hover:underline cursor-pointer after:absolute after:-inset-x-1 after:-inset-y-[11px] after:content-['']";
  const body = <>{children}<span aria-hidden>›</span></>;
  if (href) return <Link href={href} aria-label={label} className={cls}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} aria-label={label} className={cls}>{body}</button>;
  return null;
}

export type TagTone = "plain" | "action" | "out" | "live";
const TAG: Record<TagTone, string> = { plain: "bg-bg", action: "bg-state-alert", out: "bg-source-secondary", live: "bg-source-highlight" };

/** Tag (2500:25): altura 18, padding 2×6, raio 2, Share Tech 12 caixa alta. Também é o slot direito · informação. */
export function Tag({ children, tone = "plain" }: { children: ReactNode; tone?: TagTone }) {
  return <span className={`type-label inline-flex shrink-0 items-center self-start whitespace-nowrap rounded-[2px] px-1.5 py-0.5 text-display ${TAG[tone]}`}>{children}</span>;
}

/** Rótulo de seção dentro do cartão ("LÁ FORA", "DENTRO · GROW FUNDO"). */
export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="type-label text-text-secondary">{children}</p>;
}

/** Botão (2500:42): altura 48, raio 10, Share Tech 16 caixa alta; o principal leva "→" e o secundário "›". */
export function LgButton({ label, href, onClick, kind = "primary", type = "button", disabled = false, ariaLabel }: { label: string; href?: string | null; onClick?: () => void; kind?: "primary" | "secondary"; type?: "button" | "submit"; disabled?: boolean; ariaLabel?: string }) {
  const cls = `type-button flex h-12 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[10px] px-1 sm:gap-2 sm:px-4 text-center ${kind === "primary"
    ? "bg-primary text-surface hover:bg-primary-dark"
    : "border border-stroke bg-surface text-display hover:bg-surface-high"} ${disabled ? "pointer-events-none opacity-50" : "cursor-pointer"}`;
  const body = <><span className="truncate">{label}</span><span aria-hidden>{kind === "primary" ? "→" : "›"}</span></>;
  if (href) return <Link href={href} aria-label={ariaLabel} className={cls}>{body}</Link>;
  return <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel} className={cls}>{body}</button>;
}

/** Rodapé do cartão (2500:54): sempre 2 botões de mesma largura, secundário à esquerda e principal à direita, presos ao fim. */
export function CardFooter({ children }: { children: ReactNode }) {
  return <div className="mt-auto flex gap-2 pt-3">{children}</div>;
}

function cells(value: number | null, decimals: number): string[] {
  if (value == null || !Number.isFinite(value)) return ["–", "–"];
  return [...new Intl.NumberFormat("pt-BR", { useGrouping: false, maximumFractionDigits: decimals }).format(value)];
}

/**
 * Mostrador M (2500:43), o dos cartões: rótulo em cima, visor e a legenda numa tag embaixo. Largura do visor, mesma altura em
 * todos os cartões; a unidade (°, %) é uma casa do visor, como no Figma.
 */
export function GaugeM({ label, value, unit = "", decimals = 0, caption, tone = "plain", spoken }: { label: string; value: number | null; unit?: string; decimals?: number; caption?: string | null; tone?: TagTone; spoken?: string }) {
  const list = [...cells(value, decimals), ...(unit ? [unit] : [])];
  const said = spoken ?? `${label}: ${value == null ? "sem leitura" : `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: decimals }).format(value)}${unit}`}`;
  return (
    <div className="flex min-w-[72px] shrink-0 flex-col items-start gap-1.5">
      <p className="type-label whitespace-nowrap text-display">{label}</p>
      <span role="img" aria-label={said} className="inline-flex gap-0.5 rounded-lg border-[1.5px] border-display p-[3px]">
        {list.map((c, i) => <span key={i} className={`type-digit flex h-[38px] items-center justify-center rounded-md bg-display text-surface ${c === "," || c === "." ? "w-4" : "w-[29px]"}`}>{c}</span>)}
      </span>
      {caption && <Tag tone={tone}>{caption}</Tag>}
    </div>
  );
}

/** Ação em texto dentro do cartão ("DEFINIR LOCAL ›", "DESFAZER ›"): 16, verde; a área de toque passa de 44. */
export function TextAction({ children, href, onClick, disabled = false, label }: { children: ReactNode; href?: string | null; onClick?: () => void; disabled?: boolean; label?: string }) {
  const cls = `type-button relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-primary hover:underline after:absolute after:-inset-x-2 after:-inset-y-3.5 after:content-[''] ${disabled ? "pointer-events-none opacity-50" : "cursor-pointer"}`;
  const body = <>{children}<span aria-hidden>›</span></>;
  return href ? <Link href={href} aria-label={label} className={cls}>{body}</Link>
    : <button type="button" onClick={onClick} disabled={disabled} aria-label={label} className={cls}>{body}</button>;
}

/** Grade dos mostradores: 12 entre eles, todos na mesma linha de base. */
export function GaugeRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-start gap-3">{children}</div>;
}

/** Título da página (H1 · Share Tech 28) com o que fica à direita: uma tag ("2 DE 2") ou a ação da página. */
export function PageHeading({ children, right, wideRight = false }: { children: ReactNode; right?: ReactNode; wideRight?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <h1 className="type-h1 min-w-0 flex-1 text-display">{children}</h1>
      {/* wideRight: no celular, a ação da página desce para a linha de baixo e ocupa a largura toda. */}
      {right && <div className={`flex items-center gap-3 ${wideRight ? "max-md:w-full" : ""}`}>{right}</div>}
    </div>
  );
}

/** Linhas de um cartão (Configurações, Ajuda): destaque 16 e texto 14, uma linha entre elas, "›" à direita. `onClick`: abre algo na própria tela. */
export function RowList({ rows }: { rows: { title: string; body: string; href?: string | null; onClick?: () => void; active?: boolean }[] }) {
  const cls = "-mx-1 flex min-h-16 items-center gap-3 rounded-md px-1 py-3 hover:bg-surface-high";
  const inner = (r: { title: string; body: string }) => <>
    <span className="flex flex-1 flex-col gap-1">
      <span className="type-strong text-text-primary">{r.title}</span>
      <span className="type-text text-text-secondary">{r.body}</span>
    </span>
    <span aria-hidden className="type-label text-display">›</span>
  </>;
  return (
    <ul className="-mt-1 flex flex-col">
      {rows.map(r => (
        <li key={r.title} className="border-b border-stroke last:border-b-0">
          {r.onClick
            ? <button type="button" onClick={r.onClick} className={`${cls} w-[calc(100%+8px)] cursor-pointer text-left`}>{inner(r)}</button>
            : <Link href={r.href ?? "#"} aria-current={r.active ? "page" : undefined} className={`${cls} ${r.active ? "bg-surface-bobby" : ""}`}>{inner(r)}</Link>}
        </li>
      ))}
    </ul>
  );
}
