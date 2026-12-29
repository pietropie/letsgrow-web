"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { LgButton } from "@/components/lg";
import { FIELD, StrainThumb } from "@/components/plants/plant-fields";
import { useStrainNicknames, useStrains } from "@/lib/hooks";
import { findStrain, strainLine, strainMenu, type StrainOption } from "@/lib/strain-list";

const ITEM = "flex w-full items-center gap-3 rounded-md p-2 text-left";
const Lines = ({ title, body }: { title: string; body: string }) => (
  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
    <span className="text-[15px] leading-[18px] font-semibold break-words text-display">{title}</span>
    {body && <span className="text-xs leading-[14px] text-text-secondary">{body}</span>}
  </span>
);

/**
 * Campo Variedade (UX item 34; Figma VR·W1 e VR·W3), o mesmo no cadastro e na edição. Vazio: caixa de texto que abre a lista
 * de A a Z ao focar e filtra ao digitar. Preenchido: a variedade com a miniatura e "TROCAR ›". O texto digitado vale na
 * hora (`onChange` a cada letra), então salvar com a lista aberta, ou com a lista fora do ar, não perde o nome.
 * Teclado: ↑ ↓ andam, Enter escolhe, Esc fecha.
 */
export function StrainField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  /** O que valia antes de "Trocar": volta se a pessoa sair sem digitar nem escolher. */
  const before = useRef("");
  const chosenRef = useRef<HTMLButtonElement>(null);
  const focusChosen = useRef(false);
  const byKeyboard = useRef(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const strains = useStrains(open || !!value);
  const nicknames = useStrainNicknames(open && strains.isSuccess ? query : "");
  const chosen = !!value && !editing;
  const ready = strains.data !== undefined;
  const menu = strainMenu(strains.data ?? [], query, nicknames.data);
  const searching = nicknames.waiting && !menu.options.some(o => o.kind === "strain");
  const heading = searching ? "Procurando…" : menu.heading;
  const optionId = (i: number) => `${id}-o${i}`;
  const current = active < menu.options.length ? active : -1;

  useEffect(() => { if (chosen && focusChosen.current) { focusChosen.current = false; chosenRef.current?.focus(); } }, [chosen]);
  useEffect(() => { if (byKeyboard.current && current >= 0) { byKeyboard.current = false; document.getElementById(`${id}-o${current}`)?.scrollIntoView({ block: "nearest" }); } }, [current, id]);

  // A lista aberta aparece inteira: no celular, acima da barra de abas.
  useEffect(() => { if (open) menuRef.current?.scrollIntoView({ block: "nearest" }); }, [open, ready]);

  function start() { before.current = value; setQuery(""); setActive(-1); setEditing(true); setOpen(true); }
  function type(text: string) {
    setEditing(true); setQuery(text); setOpen(true); setActive(text.trim() ? 0 : -1);
    onChange(text.trim() ? findStrain(strains.data, text)?.name ?? text.trim() : before.current);
  }
  function pick(o: StrainOption) {
    focusChosen.current = o.kind !== "unknown";
    before.current = "";
    setQuery(""); setActive(-1); setOpen(false); setEditing(false);
    onChange(o.kind === "unknown" ? "" : o.kind === "strain" ? o.strain.name : o.name);
  }
  function leave() { setOpen(false); setEditing(false); setQuery(""); setActive(-1); }
  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      const n = ready ? menu.options.length : 0;
      if (!n) return;
      byKeyboard.current = true;
      setActive(e.key === "ArrowDown" ? (current + 1) % n : current <= 0 ? n - 1 : current - 1);
    } else if (e.key === "Enter") {
      // Com a lista aberta, Enter escolhe; só depois ele salva o formulário.
      if (!open) return;
      e.preventDefault();
      if (ready && current >= 0) pick(menu.options[current]);
      else if (query.trim()) pick({ kind: "custom", key: "custom", name: query.trim() });
      else setOpen(false);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      if (!query.trim() && before.current) { focusChosen.current = true; leave(); } else setOpen(false);
    }
  }

  if (chosen) {
    const strain = findStrain(strains.data, value);
    return (
      <div className="flex flex-col gap-2">
        <span id={`${id}-label`} className="type-label text-display">Variedade</span>
        <button ref={chosenRef} type="button" onClick={start} aria-labelledby={`${id}-label ${id}-name ${id}-swap`} className="flex h-[50px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] border border-stroke bg-white p-2 text-left hover:bg-surface-high">
          {strains.isPending ? <span aria-hidden className="size-8 shrink-0 rounded-lg bg-bg" /> : <StrainThumb src={strain?.image_url} size={32} />}
          <span id={`${id}-name`} className="type-strong min-w-0 flex-1 truncate text-display">{strain?.name ?? value}</span>
          <span id={`${id}-swap`} className="type-label shrink-0 text-primary">Trocar <span aria-hidden>›</span></span>
        </button>
      </div>
    );
  }

  const status = !open ? "" : strains.isPending ? "Carregando as variedades." : !ready ? "Não deu para carregar a lista." : query.trim() ? heading : "";
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="type-label self-start text-display">Variedade</label>
      <div className="relative" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) leave(); }}>
        <input id={id} type="text" role="combobox" aria-expanded={open} aria-autocomplete="list" aria-controls={open && ready ? `${id}-list` : undefined}
          aria-activedescendant={open && ready && current >= 0 ? optionId(current) : undefined}
          autoFocus={editing} autoComplete="off" autoCapitalize="words" spellCheck={false} maxLength={100} placeholder="Digite ou escolha da lista" value={query}
          onFocus={() => { if (!editing) start(); }} onClick={() => { if (!editing) start(); else setOpen(true); }}
          onChange={e => type(e.target.value)} onKeyDown={onKey} className={`${FIELD} pr-9 focus:pr-9`} />
        <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-text-secondary">▾</span>
        {open && (
          // preventDefault: tocar na lista não tira o foco do campo (e não a fecha antes do clique).
          <div ref={menuRef} onMouseDown={e => e.preventDefault()} className="absolute scroll-mb-28 md:scroll-mb-4 inset-x-0 top-full z-20 mt-2 max-h-[min(330px,45dvh)] md:max-h-[min(420px,50dvh)] overflow-y-auto overscroll-contain rounded-[10px] border border-stroke bg-white p-1 shadow-[0_4px_12px_rgba(0,0,0,0.08)]">
            {strains.isPending ? [0, 1, 2].map(i => (
              <div key={i} aria-hidden className="flex items-center gap-3 p-2 motion-safe:animate-pulse"><span className="size-10 rounded-lg bg-bg" /><span className="h-3 w-40 rounded bg-bg" /></div>
            )) : !ready ? <>
              <div className={ITEM}><Lines title="Não deu para carregar a lista." body="Você pode continuar com o nome que digitou." /></div>
              <div className="flex px-2 pb-2"><LgButton kind="secondary" label="Tentar de novo" onClick={() => void strains.refetch()} /></div>
            </> : (
              <ul id={`${id}-list`} role="listbox" aria-label="Variedades">
                {query.trim() && <li role="presentation" className="type-label px-2 pt-1.5 pb-1 text-text-secondary">{heading}</li>}
                {menu.options.map((o, i) => (
                  <li key={o.key} role="presentation">
                    <div id={optionId(i)} role="option" aria-selected={i === current} onClick={() => pick(o)} onMouseMove={() => { if (i !== current) setActive(i); }}
                      className={`${ITEM} cursor-pointer ${i === current ? "bg-surface" : ""}`}>
                      {o.kind === "strain" ? <><StrainThumb src={o.strain.image_url} /><Lines title={o.strain.name} body={strainLine(o.strain)} /></>
                        : o.kind === "unknown" ? <Lines title="Não sei" body="Dá para completar depois." />
                          : <Lines title={`Usar "${o.name}" como escrito`} body="Dá para trocar depois." />}
                    </div>
                    {o.kind === "unknown" && <p className="type-label px-2 pt-1.5 pb-1 text-text-secondary">{heading}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <p role="status" className="sr-only">{status}</p>
    </div>
  );
}
