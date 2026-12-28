/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import { CardFooter, CardTitle, LgButton, LgCard, Tag } from "@/components/lg";
import { creditsWord, groupDigits, renewDay } from "@/lib/credits";
import { routes } from "@/lib/routes";

/**
 * Peças dos créditos por consumo (UX item 33; Figma 2518:16). Só "créditos" na tela: nada de modelo, fornecedor ou dólar.
 */

/** Mostrador de créditos: casas de 29, os milhares separados por um vão, e a legenda embaixo ("CRÉDITOS", "CRÉDITOS/MÊS"). */
export function CreditDigits({ value, caption = "Créditos", size = "m" }: { value: number; caption?: string; size?: "m" | "s" }) {
  const groups = groupDigits(value).split(" ");
  const box = size === "m" ? "h-[29px] w-[29px]" : "h-6 w-6";
  return (
    <span className="flex flex-col items-start gap-1">
      <span role="img" aria-label={`${groupDigits(value)} ${caption.toLowerCase()}`} className="flex gap-2">
        {groups.map((g, gi) => (
          <span key={gi} className="flex gap-[3px]">
            {[...g].map((d, i) => <span key={i} className={`type-digit flex items-center justify-center rounded-[4px] bg-display text-source-highlight ${box}`}>{d}</span>)}
          </span>
        ))}
      </span>
      <span className="type-label text-display">{caption}</span>
    </span>
  );
}

const BOBBY = "/onboarding/bobby-feliz.png";

/** Início (CR·W1): o saldo do Bobby, quantas perguntas ele paga e, no saldo baixo, o selo amarelo e "Ver pacotes". */
export function BobbyCreditsCard({ available, tag, lowTag, text, low, askHref, packs }: {
  available: number; tag: string; lowTag: string | null; text: string; low: boolean; askHref: string; packs: boolean;
}) {
  return (
    <LgCard tone="bobby" label="Bobby">
      <CardTitle right={<span className="type-label text-display">{tag}</span>}>Bobby</CardTitle>
      <div className="flex items-center gap-3">
        <img src={BOBBY} alt="" className="h-12 w-auto shrink-0" />
        <CreditDigits value={available} />
      </div>
      {lowTag && <span className="self-start"><Tag tone="action">{lowTag}</Tag></span>}
      {!!text && <p className="type-text text-text">{text}</p>}
      <CardFooter>
        {low && packs ? <LgButton kind="secondary" label="Ver pacotes" href={routes.packs()} /> : <LgButton kind="secondary" label="Extrato" href={routes.credits()} />}
        <LgButton label="Perguntar" href={askHref} />
      </CardFooter>
    </LgCard>
  );
}

/** Chat (CR·W2): a pergunta não saiu por falta de créditos. Nada foi cobrado e o texto ficou no campo. */
export function NoCreditsCard({ cost, available, renewsAt }: { cost: number; available: number; renewsAt: string | null }) {
  const day = renewDay(renewsAt);
  return (
    <div className="flex flex-col gap-3">
      <LgCard label="Sem créditos para esta pergunta">
        <CardTitle>Sem créditos para esta pergunta</CardTitle>
        <div className="flex items-start gap-3">
          <img src={BOBBY} alt="" className="h-14 w-auto shrink-0" />
          <p className="type-text text-text">
            Para enviar, você precisa de pelo menos {creditsWord(cost)} e tem {groupDigits(available)}. A mensagem não foi enviada e nada foi cobrado.
          </p>
        </div>
        <p className="type-label normal-case text-text-secondary">Seu texto continua no campo.{day ? ` Os créditos do plano renovam em ${day}.` : ""}</p>
        <CardFooter>
          <LgButton kind="secondary" label="Ver planos" href={routes.plans()} />
          <LgButton label="Comprar pacote" href={routes.packs()} />
        </CardFooter>
      </LgCard>
      <FreeCard />
    </div>
  );
}

/** "Continua grátis": o que não gasta crédito. */
export function FreeCard({ children }: { children?: ReactNode }) {
  return (
    <LgCard label="Continua grátis">
      <CardTitle>Continua grátis</CardTitle>
      <p className="type-text text-text">Resumo diário e dica da planta não gastam créditos.</p>
      {children}
    </LgCard>
  );
}
