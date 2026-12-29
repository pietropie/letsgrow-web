"use client";

import Link from "next/link";
import { CardFooter, CardTitle, GaugeM, LgButton, LgCard, Tag } from "@/components/lg";
import { ago, gaugeOf, screenTiles, type SensorScreen } from "@/lib/sensor-cards";
import { routes } from "@/lib/routes";
import { useNow } from "@/lib/sensors";
import type { GrowResponse } from "@/shared/types/api";

/**
 * Bloco "Sensores" no painel do ambiente (Figma 28 · SN4a/W11p com Hub, SN4c sem Hub, SN4d Hub offline). Com Hub, ele
 * toma o lugar do cartão "Ambiente" de leituras manuais; tocar numa leitura abre o cartão dela na tela de sensores.
 */
export function SensorsBlock({ grow, screen, note }: { grow: GrowResponse; screen: SensorScreen; /** Plantas em fases diferentes (UX item 35). */ note?: string | null }) {
  const now = useNow();
  const sensorsHref = routes.growSensors(grow.id) ?? "#";
  const hub = screen.hub;

  if (!hub) return (
    <LgCard label="Sensores" className="!h-auto">
      <CardTitle right={<Tag>Sem Hub</Tag>}>Sensores</CardTitle>
      <p className="type-text text-text">Com um Hub, a temperatura, a umidade, a luz, o solo e a solução chegam sozinhos, sem você anotar.</p>
      <p className="type-text text-text-secondary">Leva uns 3 minutos pelo Bluetooth. Enquanto isso, as leituras manuais continuam valendo.</p>
      {grow.status !== "abandoned" && <CardFooter><LgButton kind="secondary" label="Registrar" href={routes.growReading(grow.id)} /><LgButton label="Adicionar Hub" href={routes.growAddHub(grow.id)} /></CardFooter>}
    </LgCard>
  );

  if (!hub.online) return (
    <LgCard label="Sensores" className="!h-auto">
      <CardTitle right={<Tag tone="out">Hub offline{hub.lastAt ? ` · ${ago(hub.lastAt, now)}` : ""}</Tag>}>Sensores</CardTitle>
      <p className="type-text text-text">{hub.lastAt ? `As leituras mostradas são as últimas que chegaram, ${ago(hub.lastAt, now)}.` : "O Hub ainda não mandou leituras."} Confira se ele está na tomada e se o Wi-Fi funciona.</p>
      <CardFooter><LgButton kind="secondary" label="Registrar" href={routes.growReading(grow.id)} /><LgButton label="Ver sensores" href={sensorsHref} /></CardFooter>
    </LgCard>
  );

  const tiles = screenTiles(screen);
  return (
    <LgCard label="Sensores" className="!h-auto">
      <CardTitle right={<Tag tone="live">Hub online{hub.lastAt ? ` · ${ago(hub.lastAt, now)}` : ""}</Tag>}>Sensores</CardTitle>
      {!tiles.length ? (
        <p className="type-text text-text">O Hub está online, mas ainda não chegou leitura. A primeira chega em até 5 minutos.</p>
      ) : (
        // Item 30 · lote 3: as leituras do painel também são mostradores M; tocar abre o cartão do sensor.
        <div className="flex flex-wrap gap-3">
          {tiles.map(t => {
            const g = gaugeOf({ key: t.key.split(":").pop()!, label: t.label, unit: t.unit, decimals: t.decimals, value: t.value, computed: t.computed, note: null, state: t.state, range: null, outSince: null });
            return (
              <Link key={t.key} href={`${sensorsHref}#sensor-${t.deviceId}`} aria-label={`${t.label}: abrir o sensor`} className="rounded-lg hover:bg-surface-high">
                <GaugeM label={t.label} value={g.value} unit={g.unit} decimals={g.decimals} caption={g.caption} tone={g.tone} />
              </Link>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Tag>{hub.satellites} {hub.satellites === 1 ? "satélite" : "satélites"}</Tag>
        {screen.outOfRange > 0 && <Tag tone="out">{screen.outOfRange} fora da faixa</Tag>}
      </div>
      {note && <p className="type-text text-text">{note}</p>}
      <CardFooter><LgButton kind="secondary" label="Registrar" href={routes.growReading(grow.id)} /><LgButton label="Ver sensores" href={sensorsHref} /></CardFooter>
    </LgCard>
  );
}
