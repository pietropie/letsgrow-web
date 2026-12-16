/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { EntryPage } from "@/components/entry-page";
import { ActionRow, ButtonLink, Notice, PageSubtitle, PageTitle } from "@/components/ui";
import { withPlan } from "@/lib/onboarding";

export const metadata: Metadata = { title: "Boas-vindas" };

/** Figma 2160:4851 — Comece do seu jeito (mobile (auth)/welcome.tsx). A raiz sem sessão abre aqui. */
export default async function WelcomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // UX item 31: "Começar" abre o onboarding animado, repassando o plano escolhido na landing (?plano=&periodo=).
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
  const start = withPlan("/comecar", { plano: one(q.plano), periodo: one(q.periodo) });
  return (
    <EntryPage back={false}>
      <PageTitle>Comece do seu jeito.</PageTitle>
      <PageSubtitle>Conheça, registre e acompanhe com o Bobby.</PageSubtitle>
      <div className="flex justify-center rounded-[20px] bg-surface-bobby p-5"><img src="/figma/bobby-welcome.svg" alt="" /></div>
      <Notice title="Você não precisa saber tudo" body="Veja como o LetsGrow organiza informações e ajuda a entender seu histórico." meta="Sem planta? Você também pode explorar." />
      <ButtonLink label="Começar" href={start} />
      <ButtonLink secondary label="Conhecer o aplicativo" href="/conhecer" />
      <ButtonLink secondary label="Criar minha conta" href="/criar-conta" />
      <ButtonLink secondary label="Já tenho conta" href="/entrar" />
      <ActionRow title="Site do LetsGrow" body="Conheça o app e receba novidades." href="/cultivo" external />
      <ActionRow title="Dados e privacidade" body="Entenda antes de compartilhar." href="/seus-dados" />
    </EntryPage>
  );
}
