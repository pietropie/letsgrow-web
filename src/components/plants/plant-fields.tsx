"use client";

/* eslint-disable @next/next/no-img-element */
import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Tag, TitleAction } from "@/components/lg";
import { strainTypeOptions } from "@/shared/lib/plantFacts";

/** Campos do cadastro e da edição da planta (UX item 34; Figma 2522:266 e 2522:410), no padrão do item 30. */

export const FIELD = "h-[50px] w-full rounded-[10px] border border-stroke bg-white px-3 text-base text-display outline-none! placeholder:text-text-secondary focus:border-2 focus:border-primary focus:px-[11px]";

export function LgField({ label, hint, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="type-label self-start text-display">{label}</label>
      <input id={id} aria-describedby={hint ? `${id}-note` : undefined} {...props} className={FIELD} />
      {hint && <p id={`${id}-note`} className="type-text text-text-secondary">{hint}</p>}
    </div>
  );
}

export function LgSelect({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="type-label self-start text-display">{label}</label>
      <div className="relative">
        <select id={id} value={value} onChange={e => onChange(e.target.value)} className={`${FIELD} appearance-none pr-9 cursor-pointer`}>
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-text-secondary">▾</span>
      </div>
    </div>
  );
}

/** Opções em chips: radios nativos (setas do teclado e leitor de tela sem código próprio). */
export function ChipField({ label, value, options, onChange, children }: { label: string; value: string; options: readonly { value: string; label: string }[]; onChange: (value: string) => void; children?: ReactNode }) {
  const name = useId();
  return (
    <fieldset className="flex min-w-0 flex-col">
      <legend className="type-label mb-2 text-display">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(o => (
          <label key={o.value} className={`type-label relative flex h-[34px] cursor-pointer items-center rounded-[18px] border px-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${value === o.value ? "border-display bg-display text-white" : "border-stroke bg-white text-display hover:bg-surface-high"}`}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="absolute inset-0 cursor-pointer opacity-0" />
            {o.label}
          </label>
        ))}
      </div>
      {children}
    </fieldset>
  );
}

/**
 * Tipo da planta. `marked`: a opção marcada veio da variedade (cadastro). `offer`: a variedade sugere outro tipo e a pessoa
 * decide; nada muda sozinho.
 */
export function TypeField({ value, onChange, marked, offer }: { value: string; onChange: (value: string) => void; marked?: boolean; offer?: "photo" | "auto" | null }) {
  const offerLabel = offer && strainTypeOptions.find(o => o.value === offer)?.label;
  return (
    <ChipField label="Tipo" value={value} options={strainTypeOptions} onChange={onChange}>
      <div aria-live="polite">
        {marked && <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-text-secondary"><Tag tone="action">Sugestão</Tag>Confira na embalagem da semente.</p>}
        {offerLabel && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
            <Tag tone="action">Sugestão</Tag>
            <span className="flex-1">{offerLabel}. Confira na embalagem da semente.</span>
            <TitleAction label={`Usar ${offerLabel} como tipo`} onClick={() => onChange(offer)}>Usar</TitleAction>
          </div>
        )}
      </div>
    </ChipField>
  );
}

/** Miniatura da variedade: a ilustração inteira, sem corte, ou "SEM FOTO". Só carrega ao aparecer na lista. */
export function StrainThumb({ src, size = 40 }: { src?: string | null; size?: 32 | 40 }) {
  const [broken, setBroken] = useState<string | null>(null);
  const box = `shrink-0 rounded-lg border border-stroke ${size === 32 ? "size-8" : "size-10"}`;
  if (!src || broken === src) return <span aria-hidden className={`${box} flex items-center justify-center bg-bg text-center font-label text-[9px] leading-[10px] text-text-secondary`}>SEM<br />FOTO</span>;
  return <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setBroken(src)} className={`${box} bg-surface object-contain`} />;
}
