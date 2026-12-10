"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { CardTitle, LgCard, Tag, TitleAction } from "@/components/lg";
import { routes } from "@/lib/routes";
import { SHOP_NOTICE, SHOP_TITLE, contextItems, haveLabel, labelTone, phaseBlockTitle, shopShows, shortLabel, type ShopItem, type ShopProduct } from "@/lib/shop";
import { countShopClick, useShopHave, useShopRecommendations, useShopSettings } from "@/lib/shop-client";

/**
 * Equipamentos e insumos (Figma C2–C5 e W9p, seção 2432:24180; UX 26b–26d). Nenhuma ação é o botão verde; o link abre
 * a loja em nova aba (rel sponsored) e conta o toque. Sem preço, nota ou "mais vendido"; o Bobby fica de fora.
 */
// Item 30 · lote 4: as duas ações são o botão secundário padrão (48, raio 10, Share Tech 16) — a regra da LOJA pede que
// a compra não seja empurrada, então nenhuma é o botão principal. "Ver na loja ›": a fonte não tem a seta "↗".
const ACTION = "type-button flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-[10px] border border-stroke bg-surface px-4 text-display hover:bg-surface-high disabled:opacity-50 cursor-pointer";
const tone = (t: "light" | "plain") => t === "light" ? "action" as const : "plain" as const;

export function StoreLink({ product, className, children }: { product: ShopProduct; className?: string; children: ReactNode }) {
  return (
    <a href={product.url} target="_blank" rel="noopener sponsored" onClick={() => countShopClick(product.id)} className={className}
      aria-label={`Ver ${product.name} na loja ${product.store.name} (abre em nova aba)`}>{children}</a>
  );
}

function useHave(item: ShopItem) {
  const have = useShopHave();
  const [error, setError] = useState(false);
  const run = () => { setError(false); have.mutate({ trigger: item.trigger, targets: item.targets, productId: item.product.id }, { onError: () => setError(true) }); };
  return { run, busy: have.isPending, error };
}

/** C5: o cartão inteiro, com "Por que aparece", o rótulo e as duas ações. Sem `item`, só o produto (lista da categoria). */
export function ProductCard({ product, item }: { product: ShopProduct; item?: ShopItem }) {
  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-stroke bg-surface p-4" aria-label={product.name}>
      <div className="flex flex-col gap-1">
        <span className="type-label text-display">{product.category.name}</span>
        <h3 className="type-strong text-text-primary">{product.name}</h3>
        {!!product.specs.length && <div className="flex flex-wrap gap-1.5">{product.specs.slice(0, 2).map(s => <Tag key={s}>{s}</Tag>)}</div>}
        <span className="type-text text-text-secondary">{product.store.name} · {product.store.domain}</span>
      </div>
      <div className="h-px bg-stroke" />
      {item ? <>
        <span className="type-label text-display">Por que aparece</span>
        <p className="type-text text-text">{item.reason}</p>
      </> : product.reason && <p className="type-text text-text">{product.reason}</p>}
      <Tag tone={tone(labelTone(product.label))}>{product.label_text}</Tag>
      <Actions product={product} item={item} />
    </article>
  );
}

function Actions({ product, item }: { product: ShopProduct; item?: ShopItem }) {
  const store = <StoreLink product={product} className={ACTION}>Ver na loja <span aria-hidden>›</span></StoreLink>;
  return item ? <HaveActions item={item}>{store}</HaveActions> : <div className="flex gap-2">{store}</div>;
}

function HaveActions({ item, children }: { item: ShopItem; children: ReactNode }) {
  const have = useHave(item);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        <button type="button" onClick={have.run} disabled={have.busy || !item.targets.length} className={ACTION}>{have.busy ? "Gravando…" : haveLabel(item.trigger)}<span aria-hidden>›</span></button>
        {children}
      </div>
      {have.error && <p role="alert" className="type-text text-state-error">Não foi possível gravar. Tente de novo.</p>}
    </div>
  );
}

/** A linha fixa (LOJA §2.3): a compra é da loja; podemos receber comissão sem mudar o preço. */
export function ShopNotice() {
  return <p className="type-text text-text-secondary">{SHOP_NOTICE}</p>;
}

/**
 * C2 e C3: bloco curto no painel do ambiente ("Falta no ambiente") ou na página da planta ("Para a floração"). Cada
 * linha abre a loja; o rótulo curto fica junto; "Já tenho"/"Já uso" grava e tira a indicação. Some sem indicação.
 */
export function ShopContextBlock({ title, intro, items, pageLink }: { title: string; intro?: string | null; items: ShopItem[]; pageLink: boolean }) {
  if (!items.length) return null;
  return (
    <LgCard label={title} className="!h-auto">
      <CardTitle right={pageLink ? <TitleAction href={routes.shop()}>{SHOP_TITLE}</TitleAction> : undefined}>{title}</CardTitle>
      {intro && <p className="type-text text-text">{intro}</p>}
      <ul className="-my-1 flex flex-col">
        {items.map(item => <ContextRow key={`${item.trigger}-${item.product.id}`} item={item} />)}
      </ul>
      <ShopNotice />
    </LgCard>
  );
}

function ContextRow({ item }: { item: ShopItem }) {
  const have = useHave(item);
  return (
    <li className="flex flex-col gap-1.5 border-b border-stroke py-2 last:border-b-0">
      <StoreLink product={item.product} className="flex items-center gap-2 rounded-lg hover:bg-surface-high">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="type-strong text-text-primary">{item.product.name}</span>
          {/* Na planta o motivo já está no alto do bloco (C3); a linha mostra as especificações. */}
          {(item.trigger.startsWith("plant_phase_") ? item.product.specs.join(" · ") : item.reason) && <span className="type-text text-text-secondary">{item.trigger.startsWith("plant_phase_") ? item.product.specs.join(" · ") : item.reason}</span>}
        </span>
        <Tag tone={tone(labelTone(item.product.label))}>{shortLabel(item.product)}</Tag>
        <span aria-hidden className="type-label text-display">›</span>
      </StoreLink>
      <div className="flex">
        <button type="button" onClick={have.run} disabled={have.busy || !item.targets.length} className="type-label min-h-9 rounded-[10px] border border-stroke px-3 text-display hover:bg-bg disabled:opacity-50 cursor-pointer">
          {have.busy ? "Gravando…" : haveLabel(item.trigger)}
        </button>
      </div>
      {have.error && <p role="alert" className="type-text text-state-error">Não foi possível gravar. Tente de novo.</p>}
    </li>
  );
}

/** Entrada pela Conta ou por Equipamentos do ambiente: uma linha que abre a página. */
export function ShopEntryLink({ body }: { body: string }) {
  return (
    <Link href={routes.shop()} className="flex min-h-16 items-center gap-3 rounded-2xl border border-stroke bg-surface p-4 hover:bg-surface-high">
      <span className="flex flex-1 flex-col gap-1"><span className="type-strong text-text-primary">{SHOP_TITLE}</span><span className="type-text text-text-secondary">{body}</span></span>
      <span aria-hidden className="type-label text-display">›</span>
    </Link>
  );
}

/** C2, no painel do ambiente, abaixo dos equipamentos: só com o bloco ligado e com alguma indicação. */
export function GrowShopBlock({ growId }: { growId: string }) {
  const settings = useShopSettings();
  const recs = useShopRecommendations({ growId }, shopShows(settings, "environment_block"));
  if (!shopShows(settings, "environment_block")) return null;
  return <ShopContextBlock title="Falta no ambiente" items={contextItems(recs.data ?? [])} pageLink={shopShows(settings, "page")} />;
}

/** C3, na página da planta, abaixo da fase: o título pela fase ("PARA A FLORAÇÃO") e o motivo neutro do servidor. */
export function PlantShopBlock({ plantId }: { plantId: string }) {
  const settings = useShopSettings();
  const recs = useShopRecommendations({ plantId }, shopShows(settings, "phase_block"));
  if (!shopShows(settings, "phase_block")) return null;
  const items = contextItems(recs.data ?? []);
  if (!items.length) return null;
  return <ShopContextBlock title={phaseBlockTitle(items[0].trigger)} intro={items[0].reason} items={items} pageLink={shopShows(settings, "page")} />;
}

/** Entrada pela Conta (account_entry) ou por Equipamentos do ambiente: só com a página ligada. */
export function ShopEntry({ point, body }: { point: "account_entry" | "page"; body: string }) {
  const settings = useShopSettings();
  if (!shopShows(settings, "page") || !shopShows(settings, point)) return null;
  return <ShopEntryLink body={body} />;
}
