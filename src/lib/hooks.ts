"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { BobAlertsResponse } from "@/shared/types/bob";
import type { BobbyChange, DailyBriefResponse, EventResponse, GrowResponse, GrowSummary, IdealRangesResponse, PlanStatusResponse, PlantResponse, PlantSummary } from "@/shared/types/api";
import type { EnvironmentReading, EnvironmentReadingPage, GrowArchiveResult } from "@/shared/types/features";
import { HISTORY_PAGE_SIZE, nextHistoryOffset } from "@/shared/lib/growHistory";
import type { Weather } from "@/shared/lib/homeClimate";
import { ApiError, api } from "./api";
import type { StrainItem } from "./strain-list";

/** Mesmas chaves e rotas dos hooks do mobile (hooks/useGrows, useBobAlerts, useProfile, Início). */

export function useGrows() {
  return useQuery({ queryKey: ["grows"], queryFn: () => api<GrowSummary[]>("/grows") });
}

export function useGrow(id: string | null | undefined) {
  return useQuery({ queryKey: ["grows", id], queryFn: () => api<GrowResponse>(`/grows/${id}`), enabled: !!id });
}

export function useUpdateGrow(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: object) => api<GrowResponse>(`/grows/${id}`, { method: "PATCH", body }),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ["grows"] }), client.invalidateQueries({ queryKey: ["weather", id] })]),
  });
}

/**
 * GET /weather?grow_id=: 409 = sem local (H2), 404 = de outra conta, 502/504 = o serviço não respondeu (H5). O Início e os
 * cartões de ambiente dividem a mesma chave: uma consulta por ambiente.
 */
export function useWeather(growId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["weather", growId], enabled: enabled && !!growId, staleTime: 10 * 60_000,
    // Com a tela aberta, relê a cada 15 min (como no app): clima com mais de 1 h não aparece como temperatura de agora.
    refetchInterval: 15 * 60_000,
    queryFn: () => api<Weather>(`/weather?grow_id=${growId}`),
    retry: (n, e) => n < 1 && !(e instanceof ApiError && e.response.status >= 400 && e.response.status < 500),
  });
}

export function useActivePlants() {
  return useQuery({ queryKey: ["plants", { is_active: true }], queryFn: () => api<PlantResponse[]>("/plants?is_active=true") });
}

export function usePlantSummaries() {
  return useQuery({ queryKey: ["plants", "summaries", { is_active: true }], queryFn: () => api<Record<string, PlantSummary>>("/plants/summaries?is_active=true") });
}

/** O servidor guarda o resumo por 24 h e ele não gasta consulta do plano. */
export function useDailyBrief() {
  return useQuery({ queryKey: ["plants", "daily-brief"], queryFn: () => api<DailyBriefResponse>("/plants/daily-brief"), staleTime: 60 * 60_000, retry: false });
}

export function useBobAlerts() {
  return useQuery({ queryKey: ["plants", "bob-alerts"], queryFn: () => api<BobAlertsResponse>("/plants/bob-alerts"), staleTime: 0 });
}

export function usePlanStatus() {
  return useQuery({ queryKey: ["plan-status"], queryFn: () => api<PlanStatusResponse>("/users/me/plan"), staleTime: 30_000 });
}

/** Minuto do dia (0–1439), atualizado na virada de cada minuto e ao voltar para a aba (como o useMinuteOfDay do mobile). */
export function useMinuteOfDay() {
  const read = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const [minute, setMinute] = useState(read);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => { setMinute(read()); schedule(); };
    const schedule = () => { timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50); };
    const onVisible = () => { if (document.visibilityState === "visible") { clearTimeout(timer); tick(); } };
    schedule();
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, []);
  return minute;
}

/**
 * Ambiente escolhido no Início (H7: "a escolha fica lembrada"), guardado neste navegador.
 * Sem armazenamento (aba privada), vale só enquanto a página estiver aberta.
 */
const GROW_KEY = "letsgrow-environment";
const listeners = new Set<() => void>();
let memoryGrow: string | null = null;
function readGrow() {
  try { return window.localStorage.getItem(GROW_KEY) ?? memoryGrow; } catch { return memoryGrow; }
}
export function useRememberedGrow(): [string | null, (id: string) => void] {
  const value = useSyncExternalStore(
    cb => { listeners.add(cb); return () => listeners.delete(cb); },
    readGrow,
    () => null,
  );
  const select = (id: string) => {
    memoryGrow = id;
    try { window.localStorage.setItem(GROW_KEY, id); } catch { /* fica só na memória */ }
    listeners.forEach(l => l());
  };
  return [value, select];
}

// ── Ambientes (F3) ──────────────────────────────────────────────────────────────────────────────────────────────

export function useCreateGrow() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: object) => api<GrowResponse>("/grows", { method: "POST", body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["grows"] }),
  });
}

/**
 * Arquivar (DELETE) ou restaurar um ambiente. O servidor arquiva as plantas ativas na mesma transação e restaura só
 * as que foram junto. 403 ao restaurar = limite do plano; nada mudou.
 */
export function useArchiveGrow(id: string, action: "archive" | "restore") {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<GrowArchiveResult>(action === "archive" ? `/grows/${id}` : `/grows/${id}/restore`, { method: action === "archive" ? "DELETE" : "POST" }),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ["grows"] }), client.invalidateQueries({ queryKey: ["plants"] })]),
  });
}

export function useGrowPlants(growId: string | null | undefined) {
  return useQuery({
    queryKey: ["plants", { grow_id: growId, is_active: true }], enabled: !!growId,
    queryFn: () => api<PlantResponse[]>(`/plants?grow_id=${growId}&is_active=true`),
  });
}

export type ReadingInput = { observed_at: string; temperature_c: number | null; humidity_rh: number | null; notes: string | null };

export function useEnvironmentReading(growId?: string | null, readingId?: string | null) {
  return useQuery({
    queryKey: ["grows", growId, "readings", readingId], enabled: !!growId && !!readingId,
    queryFn: () => api<EnvironmentReading>(`/grows/${growId}/readings/${readingId}`),
  });
}

/** O mesmo que o mobile invalida: medições do ambiente, cartões e observações do Bobby usam estes registros. */
function invalidateReadings(client: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    client.invalidateQueries({ queryKey: ["grows"] }),
    client.invalidateQueries({ queryKey: ["plants", "bob-alerts"] }),
    client.invalidateQueries({ queryKey: ["plants", "summaries"] }),
  ]);
}

export function useSaveEnvironmentReading(growId?: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: ReadingInput }) => id
      ? api<EnvironmentReading>(`/grows/${growId}/readings/${id}`, { method: "PATCH", body })
      : api<EnvironmentReading>(`/grows/${growId}/readings`, { method: "POST", body }),
    onSuccess: () => invalidateReadings(client),
  });
}

export function useDeleteEnvironmentReading(growId?: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (readingId: string) => api(`/grows/${growId}/readings/${readingId}`, { method: "DELETE" }),
    onSuccess: () => invalidateReadings(client),
  });
}

export function useEnvironmentReadings(growId?: string | null) {
  return useInfiniteQuery({
    queryKey: ["grows", growId, "readings", "list"], enabled: !!growId, initialPageParam: 0,
    queryFn: ({ pageParam }) => api<EnvironmentReadingPage>(`/grows/${growId}/readings?limit=${HISTORY_PAGE_SIZE}&offset=${pageParam}`),
    getNextPageParam: (last, pages) => nextHistoryOffset(pages.reduce((n, p) => n + p.items.length, 0), last.total),
  });
}

// ── Plantas e diário (F4) ───────────────────────────────────────────────────────────────────────────────────────

/** GET /plants com filtros opcionais (mesma chave do usePlants do mobile). */
export function usePlants(params?: { grow_id?: string; is_active?: boolean }) {
  const qs = new URLSearchParams(Object.entries(params ?? {}).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString();
  return useQuery({ queryKey: ["plants", params], queryFn: () => api<PlantResponse[]>(`/plants${qs ? `?${qs}` : ""}`) });
}

export function usePlant(plantId: string | null | undefined) {
  return useQuery({ queryKey: ["plants", plantId], queryFn: () => api<PlantResponse>(`/plants/${plantId}`), enabled: !!plantId });
}

export function useEvents(plantId: string | null | undefined) {
  return useQuery({ queryKey: ["plants", plantId, "events"], queryFn: () => api<EventResponse[]>(`/plants/${plantId}/events`), enabled: !!plantId });
}

/** O que o Bobby mudou sozinho nas estimativas da planta, da mais nova para a mais antiga (UX item 35). */
export function useBobbyChanges(plantId: string) {
  return useQuery({ queryKey: ["plants", plantId, "bobby-changes"], queryFn: () => api<BobbyChange[]>(`/plants/${plantId}/bobby-changes`), retry: false });
}

/** As metas do ambiente e as fases que contam para elas (UX item 35). A rota existe desde os sensores; `phase_mix` é novo. */
export function useIdealRanges(growId: string, enabled: boolean) {
  return useQuery({ queryKey: ["grows", growId, "ideal-ranges"], queryFn: () => api<IdealRangesResponse>(`/grows/${growId}/ideal-ranges`), enabled, retry: false });
}

export type PlantPayload = {
  display_name?: string | null; strain_name?: string; strain_type?: "photo" | "auto" | "unknown"; genetics?: string | null; seed_type?: string;
  grow_id?: string; pot_label?: string | null; germination_date?: string | null; current_phase?: string;
};

export function useCreatePlant() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: PlantPayload) => api<PlantResponse>("/plants", { method: "POST", body }),
    // ['grows'] carrega active_plant_count ("N plantas" no Início, em Ambientes e em Plantas).
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ["plants"] }), client.invalidateQueries({ queryKey: ["grows"] })]),
  });
}

export function useUpdatePlant(plantId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: PlantPayload) => api<PlantResponse>(`/plants/${plantId}`, { method: "PATCH", body }),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ["plants"] }), client.invalidateQueries({ queryKey: ["grows"] })]),
  });
}

/** Depois de criar, editar ou apagar um registro: o diário, a ficha e os resumos leem dele. */
export function useInvalidateDiary() {
  const client = useQueryClient();
  return (plantIds: (string | null | undefined)[] = []) => Promise.all([
    ...plantIds.filter(Boolean).map(id => client.invalidateQueries({ queryKey: ["plants", id, "events"] })),
    client.invalidateQueries({ queryKey: ["diary"] }),
    client.invalidateQueries({ queryKey: ["plants"] }),
    client.invalidateQueries({ queryKey: ["grows"] }),
  ]);
}

/**
 * A lista do campo Variedade (item 34), inteira e de uma vez. As imagens são URLs temporárias que mudam a cada resposta:
 * a lista vale 30 min (as URLs, 24 h) e não recarrega ao voltar para a aba, para as miniaturas não baixarem de novo.
 */
export function useStrains(enabled: boolean) {
  return useQuery({ queryKey: ["strains", "list"], queryFn: () => api<StrainItem[]>("/strains/search"), enabled, staleTime: 30 * 60_000, gcTime: 60 * 60_000, refetchOnWindowFocus: false, retry: 1 });
}

/** Apelidos não vêm na lista: a API procura depois de 300 ms sem digitar. Se falhar, fica só o filtro local. */
export function useStrainNicknames(text: string) {
  const q = text.trim();
  const [settled, setSettled] = useState("");
  useEffect(() => { const t = setTimeout(() => setSettled(q), 300); return () => clearTimeout(t); }, [q]);
  const ask = q.length >= 2;
  const query = useQuery({ queryKey: ["strains", "search", q], queryFn: () => api<StrainItem[]>(`/strains/search?q=${encodeURIComponent(q)}&limit=50`), enabled: ask && settled === q, staleTime: 30 * 60_000, refetchOnWindowFocus: false, retry: false });
  return { data: ask ? query.data : undefined, waiting: ask && query.isPending };
}
