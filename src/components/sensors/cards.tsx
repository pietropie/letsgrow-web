"use client";

import type { ReactNode } from "react";
import { CardFooter, CardTitle, GaugeM, GaugeRow, LgButton, LgCard, Tag } from "@/components/lg";
import { ago, clock, gaugeOf, outSinceText, rangeLine, rounded, type ViewCard, type ViewHistory, type ViewHub, type ViewMetric } from "@/lib/sensor-cards";

/**
 * Sensores no padrão do item 30 (lote 3, W36 2505:1452): título padrão sem bolinha, a hora da leitura no slot em cinza,
 * mostradores M de 3 casas com o valor exato na legenda, "perto do limite" em rosa e o histórico em barras cinza (rosa só
 * fora da faixa). Nenhum texto fala em placa, MAC ou Serial Monitor.
 */

/** HUB XXXX (W36): ONLINE em verde-claro (leitura ao vivo), a última leitura e os satélites; o rodapé vem de quem usa. */
export function HubCard({ hub, now, footer }: { hub: ViewHub; now: number; footer: ReactNode }) {
  const rel = ago(hub.lastAt, now);
  // "12:41 · há 1 min"; com mais de um dia, só "02/12 10:30" (sem repetir a hora).
  const when = rel && !rel.startsWith("há") && rel !== "agora" ? rel : [clock(hub.lastAt), rel].filter(Boolean).join(" · ");
  const since = hub.lastAt ? (ago(hub.lastAt, now)?.startsWith("há") ? clock(hub.lastAt) : ago(hub.lastAt, now)) : null;
  return (
    <LgCard label={hub.name}>
      <CardTitle right={<Tag>{hub.tag}</Tag>}>{hub.name}</CardTitle>
      <div className="flex flex-wrap gap-1.5">
        <Tag tone={hub.online ? "live" : "out"}>{hub.online ? "Online" : "Offline"}</Tag>
        <Tag>{when ? `Última leitura ${when}` : "Sem leitura ainda"}</Tag>
        <Tag>{!hub.satellites ? "Nenhum satélite" : hub.online ? `${hub.satellitesOnline} ${hub.satellitesOnline === 1 ? "satélite online" : "satélites online"}` : `${hub.satellites} ${hub.satellites === 1 ? "satélite" : "satélites"} · sem sinal`}</Tag>
      </div>
      {!hub.online && <p className="type-text text-text">{since ? `O Hub não manda dados desde ${since}. As leituras abaixo são as últimas que chegaram.` : "O Hub ainda não mandou dados."} Confira se ele está na tomada e se o Wi-Fi funciona.</p>}
      <CardFooter>{footer}</CardFooter>
    </LgCard>
  );
}

/** Histórico da medida principal: barras cinza, rosa só no trecho fora da faixa; a última barra é a mais recente. */
function History({ history, metric, right }: { history: ViewHistory; metric: ViewMetric | undefined; right?: string | null }) {
  const values = history.bars.map(b => b.value).filter((v): v is number => v != null);
  if (!values.length) return null;
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1;
  const n = (v: number | null) => v == null ? "—" : new Intl.NumberFormat("pt-BR", { maximumFractionDigits: metric?.decimals ?? 1 }).format(rounded(v, metric?.decimals ?? 1));
  return (
    <div className="flex items-center gap-3">
      <span className="type-label shrink-0 whitespace-nowrap text-display">{history.window}</span>
      <span aria-hidden className="flex h-7 items-end gap-[2px] rounded-[2px] border border-display px-1 py-0.5">
        {history.bars.map((b, i) => <span key={i} className={`w-1.5 ${b.value == null ? "h-px bg-stroke-soft" : b.state === "out" ? "bg-source-secondary" : "bg-stroke-soft"}`} style={b.value == null ? undefined : { height: `${30 + ((b.value - lo) / span) * 70}%` }} />)}
      </span>
      <span className="type-label ml-auto text-right text-display">{right ?? `Mín ${n(history.min ?? lo)} · máx ${n(history.max ?? hi)}`}</span>
    </div>
  );
}

/** O slot do cartão: a hora da leitura, sempre em cinza (no máximo uma cor por bloco). */
function slotText(card: ViewCard, now: number): string {
  const when = card.lastAt ? ago(card.lastAt, now) : null;
  if (card.status === "waiting") return "Aguardando leitura";
  if (card.status === "no_signal") return `Sem sinal${when ? ` · ${when}` : ""}`;
  if (card.status === "stale") return `Leitura antiga${when ? ` · ${when}` : ""}`;
  return `Ao vivo${when ? ` · ${when}` : ""}`;
}

/**
 * Um sensor (W36): tags do tipo e do lugar, a frase do que mede, os mostradores M, as faixas em tags, o histórico e o
 * rodapé "HISTÓRICO ›" e "AJUSTAR FAIXA →" — as faixas são por ambiente, então os dois abrem o ambiente.
 */
export function SensorCard({ card, lightOn, lightWindow, now, historyHref, rangeHref }: { card: ViewCard; lightOn: boolean | null; lightWindow?: string | null; now: number; historyHref: string | null; rangeHref: string | null }) {
  const live = card.status === "live";
  const main = card.metrics.find(m => m.key === card.history?.metric) ?? card.metrics[0];
  const out = live ? card.metrics.map(m => outSinceText(m, now)).find(Boolean) : null;
  const ranges = live ? card.metrics.map(m => rangeLine(m)).filter((x): x is string => !!x) : [];
  return (
    <LgCard label={card.title} className={card.status === "stale" ? "opacity-70" : ""}>
      <CardTitle right={<Tag>{slotText(card, now)}</Tag>}>{card.title}</CardTitle>
      <div className="flex flex-wrap gap-1.5">{card.tags.map(t => <Tag key={t}>{t}</Tag>)}</div>
      {card.about && <p className="type-text text-text">{card.about}</p>}
      {card.status === "waiting" || !card.metrics.length ? (
        <>
          <GaugeRow><GaugeM label="Leitura" value={null} caption="Sem leitura" /></GaugeRow>
          <p className="type-text text-text">A primeira leitura chega em até 5 minutos.</p>
        </>
      ) : (
        <GaugeRow>
          {card.metrics.map(m => {
            const g = gaugeOf(m, { lightOff: m.key === "lux" && lightOn === false });
            const silent = card.status === "no_signal";
            return <GaugeM key={m.key} label={m.unit && !["°C", "%"].includes(m.unit) && m.unit.toLowerCase() !== m.label.toLowerCase() ? `${m.label} · ${m.unit}` : m.label}
              value={silent ? null : g.value} unit={g.unit} decimals={g.decimals}
              caption={silent ? "Sem leitura" : card.status === "stale" ? "Leitura antiga" : g.caption} tone={silent || card.status === "stale" ? "plain" : g.tone} />;
          })}
        </GaugeRow>
      )}
      {!!ranges.length && <div className="flex flex-wrap gap-1.5">{ranges.map(r => <Tag key={r}>{r}</Tag>)}</div>}
      {live && card.history && <History history={card.history} metric={main} right={card.kind === "light" && lightWindow ? `Acesa ${lightWindow}` : null} />}
      {out && <p className="type-text text-text">{out}</p>}
      {card.status === "no_signal" && <p className="type-text text-text">O satélite parou de responder. Confira a bateria ou aproxime do Hub (até 10 metros).</p>}
      {card.status === "stale" && <p className="type-text text-text-secondary">O Hub está offline; esta é a última leitura que chegou.</p>}
      <CardFooter>
        <LgButton kind="secondary" label="Histórico" href={historyHref} />
        <LgButton label="Ajustar faixa" href={rangeHref} />
      </CardFooter>
    </LgCard>
  );
}
