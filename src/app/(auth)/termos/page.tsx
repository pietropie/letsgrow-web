import type { Metadata } from "next";
import { EntryPage } from "@/components/entry-page";
import { ActionRow, ButtonLink, Notice, PageSubtitle, PageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Termos de uso" };

/** Figma 2160:9053 — Sobre o uso do serviço (textos de letsgrow-mobile/components/account/LegalScreens.tsx). */
export default function TermsPage() {
  return (
    <EntryPage fallback="/criar-conta">
      <PageTitle>Sobre o uso do serviço</PageTitle>
      <PageSubtitle>Conheça os limites antes de continuar.</PageSubtitle>
      <Notice title="Seu conteúdo" body="Registre apenas informações que você pode compartilhar. Você controla os dados associados à sua conta." />
      <Notice white title="Bobby é uma IA" body="As respostas podem conter erros. O app não substitui avaliação médica, orientação jurídica ou atendimento de emergência." />
      {/* Conferido com o backend (services/credits.py, api/v1/ai.py, services/billing.py). Resposta interrompida cobra o que já foi usado. */}
      <Notice white title="Cobrança transparente">
        <div className="flex flex-col gap-2 text-base leading-6 text-text">
          <p>Mensagens ao Bobby e análises de foto consomem créditos. Antes de enviar uma mensagem, você vê uma estimativa. O valor final depende do que a resposta usar e aparece junto dela.</p>
          <p>Se o serviço falhar e não entregar a resposta, nada é descontado. Se você interromper uma resposta, só o que já foi usado é cobrado.</p>
          <p>Os créditos do plano renovam a cada mês e não acumulam. Os créditos comprados à parte valem pelo prazo informado no pacote.</p>
          <p>O plano e os créditos pertencem à sua conta e valem em qualquer aparelho. Assinaturas no cartão renovam automaticamente até você cancelar, e o plano continua até o fim do período já pago. No Pix, o plano não renova sozinho.</p>
        </div>
      </Notice>
      {/* O Open-Meteo gratuito pede atribuição (CC BY 4.0); o nome saiu do card do clima a pedido do usuário (2026-11-05). */}
      <Notice white id="fontes-de-dados" title="Fontes de dados">
        <div className="flex flex-col gap-2 text-base leading-6 text-text">
          <p>As informações do clima são gerais. Condições e previsões são estimativas e podem não ser exatas para o seu local ou horário.</p>
          <p>Não use estes dados como única base para decisões de segurança pessoal, aviação, navegação marítima, emergências ou outras atividades críticas. Nesses casos, consulte os serviços meteorológicos e as autoridades oficiais.</p>
          <p>Dados do clima: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="font-semibold text-primary underline">Open-Meteo.com</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a>).</p>
        </div>
      </Notice>
      <ActionRow title="Dúvidas sobre estas condições" body="Entenda como seus dados são tratados." href="/privacidade" />
      <ButtonLink secondary label="Voltar para criar conta" href="/criar-conta" />
    </EntryPage>
  );
}
