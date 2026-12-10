"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { CardFooter, CardTitle, LgButton, LgCard, Tag } from "@/components/lg";
import { Digits, SensorPhoto } from "@/components/sensors/cards";
import { RANGE_TEXT, ago, compact, screenTiles, type SensorScreen } from "@/lib/sensor-cards";
import { routes } from "@/lib/routes";
import { useNow } from "@/lib/sensors";
import type { GrowResponse } from "@/shared/types/api";

/**
 * Bloco "Sensores" no painel do ambiente (Figma 28 · SN4a/W11p com Hub, SN4c sem Hub, SN4d Hub offline). Com Hub, ele
 * toma o lugar do cartão "Ambiente" de leituras manuais; tocar numa leitura abre o cartão dela na tela de sensores.
 */
export function SensorsBlock({ grow, screen }: { grow: GrowResponse; screen: SensorScreen }) {
  const now = useNow();
  const sensorsHref = routes.growSensors(grow.id) ?? "#";
  const hub = screen.hub;

  if (!hub) return (
    <LgCard label="Sensores" className="!h-auto">
      <CardTitle right={<Tag>Sem Hub</Tag>}>Sensores</CardTitle>
      <div className="flex items-center gap-3">
        <SensorPhoto icon="sensor-hub" />
        <p className="flex-1 text-[15px] leading-[21px] text-text">Com um Hub, a temperatura, a umidade, a luz, o solo e a solução chegam sozinhos, sem você anotar.</p>
      </div>
      {grow.status !== "abandoned" && <CardFooter><LgButton label="Adicionar Hub" href={routes.growAddHub(grow.id)} /></CardFooter>}
      <p className="text-sm leading-5 text-text-secondary">Leva uns 3 minutos pelo Bluetooth. Enquanto isso, as leituras manuais continuam valendo.</p>
    </LgCard>
  );

  if (!hub.online) return (
    <LgCard label="Sensores" className="!h-auto">
      <CardTitle right={<Tag tone="out">Hub offline{hub.lastAt ? ` · ${ago(hub.lastAt, now)}` : ""}</Tag>}>Sensores</CardTitle>
      <p className="text-[15px] leading-[21px] text-text">{hub.lastAt ? `As leituras mostradas são as últimas que chegaram, ${ago(hub.lastAt, now)}.` : "O Hub ainda não mandou leituras."} Confira se ele está na tomada e se o Wi-Fi funciona.</p>
      <CardFooter><LgButton kind="secondary" label="Ver sensores" href={sensorsHref} /></CardFooter>
    </LgCard>
  );

  const tiles = screenTiles(screen);
  return (
    <LgCard label="Sensores" className="!h-auto">
      <CardTitle right={<Tag tone="live">Hub online{hub.lastAt ? ` · ${ago(hub.lastAt, now)}` : ""}</Tag>}>Sensores</CardTitle>
      {!tiles.length ? (
        <p className="text-[15px] leading-[21px] text-text">O Hub está online, mas ainda não chegou leitura. A primeira chega em até 5 minutos.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {tiles.map(t => {
            const c = compact(t.value, t.unit);
            return (
              <Link key={t.key} href={`${sensorsHref}#sensor-${t.deviceId}`} aria-label={`${t.label}: abrir o sensor`} className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-stroke p-2.5 hover:bg-surface-high">
                <span className="flex min-w-0 items-center gap-1.5"><img src={`/figma/${t.icon}.svg`} alt="" className="size-5 shrink-0" /><span className="type-label truncate text-display">{t.label}</span></span>
                <Digits value={c.value} suffix={c.prefix} decimals={c.prefix ? 0 : t.decimals} unit={t.unit} size="small" label={t.label} />
                {t.state !== "none" ? <Tag tone={t.state === "ok" ? "plain" : "out"}>{RANGE_TEXT[t.state]}</Tag> : t.computed ? <Tag>Calculado</Tag> : null}
              </Link>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Tag>{hub.satellites} {hub.satellites === 1 ? "satélite" : "satélites"}</Tag>
        {screen.outOfRange > 0 && <Tag tone="out">{screen.outOfRange} fora da faixa</Tag>}
      </div>
      <CardFooter><LgButton kind="secondary" label="Ver sensores" href={sensorsHref} /></CardFooter>
    </LgCard>
  );
}
