"use client";

import { BackLink, ButtonLink, Notice, PageSubtitle, PageTitle } from "@/components/ui";
import { useCreditBalance, useCreditEstimates } from "@/lib/bobby";
import { routes } from "@/lib/routes";

/** Figma 2160:8541 — O que consome créditos? A última linha diz se os créditos estão ativos (configuração do admin). */
export default function CreditHelpPage() {
  const balance = useCreditBalance().data;
  // Item 33: com cobrança pelo uso, não há confirmação por tarefa; os textos dizem como a cobrança funciona.
  const usage = useCreditEstimates(!!balance?.enabled).data?.pricing === "usage";
  return (
    <>
      <BackLink fallback={routes.credits()} />
      <PageTitle>O que consome créditos?</PageTitle>
      <PageSubtitle>Conhecer o serviço não consome saldo.</PageSubtitle>
      <Notice title="Incluído" body={usage ? "Cadastrar, registrar, consultar o diário, o resumo diário e a dica da planta." : "Cadastrar, registrar, consultar o diário e receber o resumo automático básico."} />
      <Notice white title="Com créditos" body={usage ? "Mensagens ao Bobby e análises de foto. A estimativa aparece antes de enviar, e o custo exato, depois da resposta." : "Tarefas adicionais solicitadas por você. O escopo e o custo aparecem antes de começar."} />
      <Notice white title="Sem cobrança duplicada" body="Reler respostas não custa créditos. Falhas técnicas sem entrega liberam o valor reservado." />
      <PageSubtitle>{usage ? "Reservamos um máximo antes de responder e devolvemos o que não foi usado." : <>Esclarecimentos necessários fazem parte do escopo confirmado. Uma tarefa diferente mostra um novo custo.{balance && !balance.enabled ? " Os créditos ainda não estão ativos: seu plano usa o limite mensal de consultas." : ""}</>}</PageSubtitle>
      <ButtonLink secondary label="Entendi" href={routes.credits()} />
    </>
  );
}
