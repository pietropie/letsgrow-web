"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Marker, PanelLabel, SegMeter } from "@/components/panel";
import type { PlanTagView } from "@/lib/plan-tag";

/**
 * Tag do plano ao lado do "Olá" (UX item 29; W13p, T3, T4). Escura nos planos pagos, clara no Free; com 80 % ou mais de
 * um limite, ganha um ponto rosa. Um clique abre o popover com Plantas, Ambientes, Bobby no mês e "Uso e plano ›":
 * 360 de largura, embaixo da tag e alinhado à esquerda dela; no celular, a largura da tela menos as margens, com o
 * fundo escurecido. Fecha com clique fora, no X, com Esc e, no celular, ao rolar a tela. O foco vai ao popover e volta
 * à tag.
 */
export function PlanTag({ view, usageHref }: { view: PlanTagView; usageHref: string }) {
  const [open, setOpen] = useState(false);
  const [phoneTop, setPhoneTop] = useState<number | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const id = useId();

  const hide = (focusTag = true) => {
    setOpen(false);
    if (focusTag) button.current?.focus();
  };
  const toggle = () => {
    if (open) return hide();
    const r = button.current?.getBoundingClientRect();
    setPhoneTop(r && window.innerWidth < 768 ? r.bottom + 10 : null);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!box.current?.contains(t) && !button.current?.contains(t)) hide(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    const onScroll = () => { if (window.innerWidth < 768) hide(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  return (
    <span className="relative shrink-0">
      <button ref={button} type="button" onClick={toggle} aria-expanded={open} aria-controls={id} aria-haspopup="dialog"
        aria-label={`Seu plano: ${view.name}${view.near ? ", perto do limite" : ""}. ${open ? "Fechar" : "Abrir"} detalhes`}
        className={`font-label flex h-[26px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-[13px] leading-4 uppercase cursor-pointer ${view.free ? "border border-display bg-surface text-display hover:bg-surface-high" : "bg-display text-surface hover:opacity-90"}`}>
        {view.name}
        {view.near && <span aria-hidden className="size-2 rounded-full bg-source-secondary" />}
        <span aria-hidden className="text-[9px]">{open ? "▴" : "▾"}</span>
      </button>
      {open && <>
        {phoneTop != null && <span aria-hidden className="fixed inset-0 z-40 bg-black/20" />}
        <div ref={box} id={id} role="dialog" aria-label={`Seu plano: ${view.name}`}
          style={phoneTop != null ? { top: phoneTop } : undefined}
          className={`z-50 flex flex-col gap-3 rounded-2xl border border-display bg-surface p-3.5 shadow-[0_6px_18px_rgba(0,0,0,0.12)] ${phoneTop != null ? "fixed inset-x-4" : "absolute top-[calc(100%+10px)] left-0 w-[360px]"}`}>
          <span aria-hidden className={`absolute -top-[7px] size-3 rotate-45 border-t border-l border-display bg-surface ${phoneTop != null ? "hidden" : "left-5"}`} />
          <div className="flex items-center gap-2.5 border-b border-stroke pb-2.5">
            <h2 className="font-label text-lg leading-6 text-display uppercase">Seu plano</h2>
            <Marker>{view.name}</Marker>
            <button ref={close} type="button" onClick={() => hide()} aria-label="Fechar" className="ml-auto flex size-9 items-center justify-center rounded-full hover:bg-bg cursor-pointer">
              <svg width={14} height={14} viewBox="0 0 12 12" fill="none" aria-hidden><path d="M2 2L10 10M10 2L2 10" strokeWidth={1.4} strokeLinecap="round" stroke="var(--color-display)" /></svg>
            </button>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-3">
            {view.meters.map(m => (
              <div key={m.label} className="flex min-w-0 flex-col gap-1.5">
                <PanelLabel>{m.label}</PanelLabel>
                {m.seg ? <SegMeter filled={m.seg.used} total={m.seg.total} /> : view.meters.some(x => x.seg) && <span aria-hidden className="h-[22px]" />}
                <Marker tone={m.pink ? "out" : "plain"}>{m.value}</Marker>
              </div>
            ))}
          </div>
          {view.line && <p className="text-[15px] leading-[21px] text-text">{view.line}</p>}
          <Link href={usageHref} onClick={() => setOpen(false)} className="font-label flex min-h-9 items-center self-end text-[13px] leading-4 text-display uppercase hover:underline">Uso e plano ›</Link>
        </div>
      </>}
    </span>
  );
}
