/**
 * Destinos das telas web. As áreas que ainda não foram construídas (WEBAPP.md §6) devolvem null, e o
 * botão ou link que levaria até elas não aparece: nada de ação que leva a uma tela vazia.
 * Ao entregar uma fase, troque o null pelo caminho.
 */
export const routes = {
  grows: () => "/ambientes",
  archivedGrows: () => "/ambientes/arquivados",
  newGrow: (): string | null => "/ambientes/novo",
  growPanel: (growId: string): string | null => `/ambientes/${growId}`,
  growEdit: (growId: string) => `/ambientes/${growId}/editar`,
  growEquipment: (growId: string) => `/ambientes/${growId}/equipamentos`,
  growEquipmentForm: (growId: string, kind: string) => `/ambientes/${growId}/equipamentos/${kind}`,
  growHistory: (growId: string) => `/ambientes/${growId}/historico`,
  growReading: (growId: string, readingId?: string): string | null => `/ambientes/${growId}/registro${readingId ? `?leitura=${readingId}` : ""}`,
  growSensors: (growId: string): string | null => `/ambientes/${growId}/sensores`,
  /** Adicionar Hub por Bluetooth (Figma 27, H1–H7). */
  growAddHub: (growId: string): string | null => `/ambientes/${growId}/sensores/hub`,
  /** Relés do Hub (Figma 28 · W12p). */
  growRelays: (growId: string): string | null => `/ambientes/${growId}/sensores/reles`,
  plants: () => "/plantas",
  plantsCalendar: (): string | null => "/plantas?modo=calendario",
  archivedPlants: () => "/plantas/arquivadas",
  newPlant: (growId?: string): string | null => `/plantas/nova${growId ? `?ambiente=${growId}` : ""}`,
  plant: (plantId: string): string | null => `/plantas/${plantId}`,
  /** A ficha já com "Arquivar planta?" aberto (cartão de limite do plano). */
  plantArchive: (plantId: string) => `/plantas/${plantId}?arquivar=1`,
  /** O histórico de estimativas que o Bobby mudou (UX item 35). */
  plantChanges: (plantId: string) => `/plantas/${plantId}/mudancas`,
  /** A ficha já no cartão "Confirmar fase" (linha FASE do Início). */
  plantPhaseRequest: (plantId: string) => `/plantas/${plantId}#confirmar-fase`,
  plantInfo: (plantId: string) => `/plantas/${plantId}/informacoes`,
  plantPhotos: (plantId: string) => `/plantas/${plantId}/fotos`,
  plantDiary: (plantId: string, opts?: { novo?: boolean }): string | null => `/plantas/${plantId}/diario${opts?.novo ? "?novo=1" : ""}`,
  diaryEntry: (plantId: string, eventId: string) => `/plantas/${plantId}/registro/${eventId}`,
  termHelp: () => "/plantas/ajuda",
  bobby: (): string | null => "/bobby",
  /** Abre o Bobby com uma pergunta pronta (dica do clima, resumo): ela é enviada numa conversa nova. */
  bobbyAsk: (prompt: string, ctx?: { grow_id?: string; plant_id?: string | null }): string | null => `/bobby?${query({ pergunta: prompt, planta: ctx?.plant_id, ambiente: ctx?.grow_id })}`,
  /** Abre o Bobby com a pergunta escrita e o contexto, sem enviar: a pessoa confirma (sugestões do Início, item 20). */
  bobbyDraft: (prompt: string, ctx?: { grow_id?: string | null; plant_id?: string | null }) => `/bobby?${query({ rascunho: prompt, planta: ctx?.plant_id, ambiente: ctx?.grow_id })}`,
  /** Abre o Bobby já com a planta ou o ambiente como contexto, sem enviar nada. */
  bobbyWith: (ctx: { plantId?: string | null; growId?: string | null }) => `/bobby${ctx.plantId || ctx.growId ? `?${query({ planta: ctx.plantId, ambiente: ctx.growId })}` : ""}`,
  bobbyObservation: (plantId?: string): string | null => `/bobby/observacao${plantId ? `?planta=${plantId}` : ""}`,
  bobbyObservationBase: (plantId: string, alertId?: string) => `/bobby/base?${query({ planta: plantId, alerta: alertId })}`,
  bobbyObservationFeedback: (plantId: string, alertId?: string) => `/bobby/aviso?${query({ planta: plantId, alerta: alertId })}`,
  bobbyMemory: () => "/bobby/memoria",
  /** Reabre uma conversa salva (reler não custa nada). */
  bobbyConversation: (id: string) => `/bobby?conversa=${id}`,
  account: () => "/conta",
  credits: () => "/conta/creditos",
  creditHelp: () => "/conta/creditos/o-que-consome",
  creditLog: () => "/conta/creditos/historico",
  packs: () => "/conta/creditos/pacotes",
  plans: () => "/conta/planos",
  notifications: () => "/conta/notificacoes",
  notificationPrefs: () => "/conta/notificacoes/editar",
  accountData: () => "/conta/privacidade",
  beforeSharing: () => "/conta/privacidade/antes-de-compartilhar",
  dataExport: () => "/conta/privacidade/copia",
  deleteAccount: () => "/conta/privacidade/excluir",
  support: () => "/conta/suporte",
  help: () => "/como-funciona",
  /** Equipamentos e insumos (UX 26b–26d): a página e a lista de uma categoria. Só aparece com os interruptores de /shop/settings. */
  shop: () => "/equipamentos",
  shopCategory: (key: string) => `/equipamentos?categoria=${encodeURIComponent(key)}`,
  install: () => "/instalar",
  /** Termos já no bloco "Fontes de dados" (aviso do clima, UX item 37). */
  weatherSources: () => "/termos#fontes-de-dados",
};

function query(params: Record<string, string | null | undefined>) {
  return new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1])).toString();
}
