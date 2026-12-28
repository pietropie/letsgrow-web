"use client";

import { AccountBack, PLAN_NAMES } from "@/components/account";
import { CreditDigits } from "@/components/credits";
import { CardFooter, CardTitle, LgButton, LgCard, PageHeading } from "@/components/lg";
import { useCreditHistory } from "@/lib/account";
import { useCreditEstimates } from "@/lib/bobby";
import { groupDigits, ledgerRow, monthName, renewDay, taskEstimate, type LedgerItem } from "@/lib/credits";
import { ActionRow, Button, Notice, PageSubtitle, PageTitle, Spinner } from "@/components/ui";
import { UsageError, UsageMeter } from "@/components/usage";
import { useBillingCatalog, useCreditPackages } from "@/lib/account";
import { useCreditBalance } from "@/lib/bobby";
import { usePlanStatus } from "@/lib/hooks";
import { useUsage } from "@/lib/usage-client";
import { routes } from "@/lib/routes";
import { shortDayMonth } from "@/shared/lib/dates";

/**
 * Figma 2160:8453 (Seus créditos; desktop W19), mobile account/credits.tsx. Com os créditos ligados (admin), o saldo real;
 * desligados, o plano funciona pelo limite mensal de consultas do Bobby e o contador real aparece no lugar.
 */
export default function CreditsPage() {
  const balance = useCreditBalance();
  // Item 33 (CR·W3): com os créditos ligados, saldo, o que é um crédito e o extrato do mês.
  if (balance.data?.enabled) return <CreditsV2 />;
  return <CreditsLegacy />;
}

function CreditsLegacy() {
  const balance = useCreditBalance();
  const plan = usePlanStatus();
  const usage = useUsage();
  // "Comprar créditos" só aparece com pacote à venda na web.
  const catalog = useBillingCatalog(), packages = useCreditPackages();
  const packs = !!catalog.data?.web_enabled && !!packages.data?.length;

  function summary() {
    const b = balance.data!, p = plan.data!;
    const planName = PLAN_NAMES[p.effective_plan] ?? p.effective_plan;
    if (b.enabled) {
      const renew = shortDayMonth(b.renews_at);
      const parts = b.extra_available ? [b.plan_available ? `${b.plan_available} do plano` : null, `${b.extra_available} extras`].filter(Boolean) : b.plan_available ? ["Créditos incluídos no plano"] : [];
      return <Notice title={`${b.available} ${b.available === 1 ? "crédito disponível" : "créditos disponíveis"}`}
        body={renew ? `Renovação do saldo do plano: ${renew}.` : "Seu plano não inclui créditos mensais."}
        meta={parts.length ? parts.join(" · ") : `Plano ${planName}`} />;
    }
    const limit = p.ai_queries_per_month;
    // A cota renova no dia 1 do mês seguinte; é uma data de calendário, lida pela parte da data para o fuso não voltar um dia.
    const now = new Date();
    const reset = shortDayMonth(p.ai_queries_renews_at ? `${p.ai_queries_renews_at.slice(0, 10)}T12:00:00` : new Date(now.getFullYear(), now.getMonth() + 1, 1, 12).toISOString());
    return <Notice title={limit == null ? `${p.ai_queries_used} consultas do Bobby usadas` : `${p.ai_queries_used} de ${limit} consultas do Bobby usadas`}
      body={reset ? `Renovação do limite do plano: ${reset}.` : "Data de renovação não informada."}
      meta={`Plano ${planName} · créditos não estão ativos`} />;
  }

  return (
    <>
      <AccountBack />
      <PageTitle>Créditos e plano</PageTitle>
      <PageSubtitle>Uso do Bobby e saldo em um só lugar</PageSubtitle>
      {/* UX item 16 (W24): o mostrador completo no lugar do resumo, quando o GET /usage estiver ligado. */}
      {usage.status === "ok" ? <UsageMeter usage={usage.usage} packs={packs} />
        : usage.status === "error" ? <UsageError onRetry={usage.retry} />
        : usage.status === "loading" || balance.isPending || plan.isPending ? <Spinner />
        : !balance.data || !plan.data ? <Button secondary label="Não foi possível carregar. Tentar novamente" onClick={() => { void balance.refetch(); void plan.refetch(); }} />
        : summary()}
      <ActionRow title="O que é incluído?" body="Registros, histórico e resumo automático básico." href={routes.creditHelp()} />
      <ActionRow title="Histórico de uso" body="Veja tarefas e eventuais estornos." href={routes.creditLog()} />
      <ActionRow title="Créditos extras" body="Saldo extra sem mudar seu plano." href={routes.packs()} />
      <ActionRow title="Planos" body={plan.data ? `Seu plano atual: ${PLAN_NAMES[plan.data.effective_plan] ?? plan.data.effective_plan}` : "Limites e assinatura."} href={routes.plans()} />
      <PageSubtitle>Você verá o custo antes de cada tarefa paga. Bobby não gasta seu saldo por iniciativa própria.</PageSubtitle>
    </>
  );
}

/** Uma linha de duas pontas: título e detalhe à esquerda, o número à direita. */
function Line({ title, meta, value, strong = true }: { title: string; meta: string; value: string; strong?: boolean }) {
  return (
    <li className="flex items-center gap-3 border-b border-stroke py-3 first:pt-0">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="type-strong text-text-primary">{title}</span>
        {!!meta && <span className="type-label normal-case text-text-secondary">{meta}</span>}
      </span>
      <span className={`shrink-0 text-base leading-5 text-text-primary ${strong ? "font-bold" : ""}`}>{value}</span>
    </li>
  );
}

function CreditsV2() {
  const balance = useCreditBalance();
  const plan = usePlanStatus();
  const estimates = useCreditEstimates();
  const history = useCreditHistory();
  const catalog = useBillingCatalog(), packages = useCreditPackages();
  const packs = !!catalog.data?.web_enabled && !!packages.data?.length;
  const b = balance.data!;
  const planName = plan.data ? PLAN_NAMES[plan.data.effective_plan] ?? plan.data.effective_plan : null;
  const day = renewDay(b.renews_at);
  const chat = taskEstimate(estimates.data, "chat_message"), photo = taskEstimate(estimates.data, "photo_analysis");
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const items = ((history.data?.items ?? []) as LedgerItem[]).filter(i => { const d = new Date(i.occurred_at); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); });
  const explain = [
    "É a medida do trabalho do Bobby.",
    chat ? `Uma mensagem gasta cerca de ${chat.estimate} créditos${photo ? ` e uma análise de foto, cerca de ${photo.estimate}` : ""}.` : null,
    "Mensagens com foto ou PDF e respostas longas gastam mais; o valor exato aparece no extrato. Resumo diário e dica da planta não gastam.",
  ].filter(Boolean).join(" ");

  return (
    <>
      <AccountBack />
      <PageHeading>Créditos</PageHeading>
      <div className="@container">
        <div className="grid gap-3 @min-[740px]:grid-cols-2 @min-[740px]:items-start @min-[740px]:gap-6">
          <div className="flex flex-col gap-3 @min-[740px]:gap-6">
            <LgCard label="Saldo">
              <CardTitle right={<span className="type-label text-display">Agora</span>}>Saldo</CardTitle>
              <CreditDigits value={b.available} />
              <ul className="flex flex-col">
                <Line title={planName ? `Do plano ${planName}` : "Do plano"} meta={day ? `Renova em ${day} · não acumula` : "Não acumula"} value={groupDigits(b.plan_available)} />
                <Line title="De pacotes" meta="Valem 12 meses a partir da compra" value={groupDigits(b.extra_available)} />
              </ul>
              <p className="type-label normal-case text-text-secondary">Primeiro gastamos os créditos do plano; os do pacote ficam para depois.</p>
              <CardFooter>
                <LgButton kind="secondary" label="Ver planos" href={routes.plans()} />
                {packs && <LgButton label="Comprar pacote" href={routes.packs()} />}
              </CardFooter>
            </LgCard>
            <LgCard label="O que é um crédito?">
              <CardTitle>O que é um crédito?</CardTitle>
              <p className="type-text text-text">{explain}</p>
            </LgCard>
          </div>
          <LgCard label="Extrato">
            <CardTitle right={<span className="type-label text-display">{monthName(month)}</span>}>Extrato</CardTitle>
            {history.isPending ? <Spinner />
              : !history.data ? <LgButton kind="secondary" label="Tentar novamente" onClick={() => void history.refetch()} />
              : !items.length ? <p className="type-text text-text-secondary">Nenhum uso neste mês. As mensagens ao Bobby, as análises de foto e as compras aparecem aqui.</p>
              : <ul className="flex flex-col">{items.map(i => { const r = ledgerRow(i); return <Line key={i.id} title={r.title} meta={r.meta} value={r.amount} />; })}</ul>}
            <p className="type-label normal-case text-text-secondary">Devoluções aparecem junto do uso: o sistema reserva o máximo antes de responder e cobra só o que foi usado.</p>
            <CardFooter><LgButton kind="secondary" label="Histórico completo" href={routes.creditLog()} /></CardFooter>
          </LgCard>
        </div>
      </div>
    </>
  );
}
