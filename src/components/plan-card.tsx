"use client";

import { CardFooter, CardTitle, LgButton, LgCard, RowList, Tag } from "@/components/lg";
import { SegMeter } from "@/components/panel";
import { useAccountBilling, useCreditPackages, useBillingCatalog, useFeatureFlag, usePlanConfigs } from "@/lib/account";
import { accountPlanView, type AccountPlanView } from "@/lib/account-v2";
import { planBandView, type Meter } from "@/lib/home-v3";
import { normalizePlan } from "@/lib/plans";
import { useRecommendation } from "@/lib/recommendation-client";
import { routes } from "@/lib/routes";
import { useMe } from "@/lib/session-client";
import { useUsage } from "@/lib/usage-client";

/**
 * Minha conta v2 (UX item 21; Figma A1–A4, web W31): perfil só leitura, o cartão "Plano e uso" enxuto e as linhas
 * agrupadas. Substitui o card "Seu plano" do item 19 (sem benefícios nem preço; a comparação fica em Planos).
 */

/** Junta /billing/recommendation, /usage e /billing/subscription. null enquanto carrega ou se algum falhar. */
export function useAccountPlan(exploring: boolean): { view: AccountPlanView; planName: string; free: boolean; playUrl?: string } | null {
  const me = useMe().data;
  const plans = usePlanConfigs().data;
  const billing = useAccountBilling();
  const catalog = useBillingCatalog().data;
  const packages = useCreditPackages().data;
  const flag = useFeatureFlag("plan_switch");
  const usage = useUsage();
  const recommendation = useRecommendation();
  if (!plans || flag.isPending || billing.isPending || usage.status === "loading" || recommendation.status !== "ok") return null;
  const rec = recommendation.rec;
  const label = (key: string | null) => key ? plans.find(p => p.plan_key === normalizePlan(key))?.label ?? null : null;
  const planName = label(rec.current_plan);
  if (!planName) return null;
  const u = usage.status === "ok" ? usage.usage : null;
  const band = planBandView(rec, u, label(rec.plan_key));
  const view = accountPlanView({
    rec, usage: u, sub: billing.data?.current ?? null, meters: band.meters, offerText: band.offer?.text ?? null,
    recommendedLabel: label(rec.plan_key), exploring,
    canBuy: flag.enabled || me?.is_dev_mode === true,
    packs: !!catalog?.web_enabled && !!packages?.length,
  });
  return { view, planName, free: rec.current_plan === "free", playUrl: billing.data?.play_manage_url };
}

/* ── Minha conta padronizada (UX item 30, lote 1; web W31 2502:627, app A31 2502:264). ── */

function MeterBlock({ m, room }: { m: Meter; room: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <p className="type-label text-display">{m.label}</p>
      {m.seg ? <SegMeter filled={m.seg.used} total={m.seg.total} /> : room ? <span aria-hidden className="h-[22px]" /> : null}
      <Tag tone={m.mark === "limit" || m.mark === "out" ? "out" : "plain"}>{m.value}</Tag>
    </div>
  );
}

/** Perfil (só leitura): inicial num quadro escuro, nome e e-mail. */
export function AccountProfile({ name, email, exploring }: { name: string | null; email: string | null; exploring: boolean }) {
  const initial = (name || email || "?").trim().charAt(0).toUpperCase();
  return (
    <LgCard label="Perfil" className="!h-auto">
      <div className="flex items-center gap-3">
        <span aria-hidden className="type-h1 flex size-12 shrink-0 items-center justify-center rounded-md bg-display text-surface">{initial}</span>
        <div className="min-w-0 flex-1">
          <p className="type-strong truncate text-text-primary">{name || "Sua conta"}</p>
          <p className="type-text truncate text-text-secondary" title={email ?? undefined}>{[email, exploring ? "explorando" : "conta privada"].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
    </LgCard>
  );
}

/**
 * "SEU PLANO" (W31): o nome do plano no slot, os três medidores, a situação e o rodapé padrão — "USO E HISTÓRICO ›" e a
 * ação do estado (fazer upgrade, comprar créditos ou gerenciar a assinatura).
 */
export function AccountPlanCard({ planName, view, active, playUrl }: { planName: string; view: AccountPlanView; active: boolean; playUrl?: string }) {
  const primary = view.primary ? <LgButton label={view.primary.label} href={view.primary.to === "packs" ? routes.packs() : routes.plans()} />
    : view.manage === "play" && playUrl ? <LgButton label="Google Play" href={playUrl} ariaLabel="Gerenciar no Google Play" />
    : view.manage ? <LgButton label="Assinatura" href={routes.plans()} ariaLabel="Gerenciar assinatura" />
    : view.link ? <LgButton label={view.link.label} href={routes.plans()} />
    : null;
  return (
    <LgCard label="Seu plano" className={`!h-auto ${active ? "!border-primary" : ""}`}>
      <CardTitle right={<Tag>{planName}</Tag>}>Seu plano</CardTitle>
      <div className="flex flex-wrap gap-x-6 gap-y-3">{view.meters.map(m => <MeterBlock key={m.label} m={m} room={view.meters.some(x => !!x.seg)} />)}</div>
      {view.situation && <p className="type-text text-text">{view.situation}</p>}
      {view.notice && <p className="type-text text-text">{view.notice}</p>}
      {view.offer && <p className="type-text text-text">{view.offer}</p>}
      <CardFooter>
        <LgButton kind="secondary" label="Uso e histórico" href={routes.credits()} />
        {primary}
      </CardFooter>
    </LgCard>
  );
}

/** Um grupo de linhas num cartão (Configurações, Ajuda, Neste aparelho), com o título padrão. */
export function RowGroup({ title, rows }: { title: string; rows: { title: string; body: string; href: string | null; active?: boolean }[] }) {
  return (
    <LgCard label={title} className="!h-auto">
      <CardTitle>{title}</CardTitle>
      <RowList rows={rows} />
    </LgCard>
  );
}
