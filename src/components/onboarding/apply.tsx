"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { ApiError, api } from "@/lib/api";
import { STORAGE_KEY, growName, onboardingBody, onboardingSaved, parseStored, type Stored } from "@/lib/onboarding";
import { useMe } from "@/lib/session-client";
import { todayLocalDate } from "@/shared/lib/dates";
import type { GrowResponse, GrowSummary } from "@/shared/types/api";

/**
 * Onboarding (UX item 31): depois do cadastro e do e-mail confirmado, na primeira abertura do app, as respostas
 * guardadas no navegador viram o primeiro ambiente e a primeira planta — só se a conta ainda não tiver ambiente,
 * para nunca duplicar. Experiência, objetivo e Hub vão para PATCH /users/me (grow_experience, grow_goal, hub_interest);
 * enquanto o backend não grava esses campos (a resposta volta sem eles), ficam guardados e o app tenta de novo na
 * próxima abertura. Não mostra nada na tela.
 */
export function OnboardingApply() {
  const me = useMe();
  const client = useQueryClient();
  const running = useRef(false);

  useEffect(() => {
    if (!me.data || running.current) return;
    let stored: Stored | null = null;
    try { stored = parseStored(window.localStorage.getItem(STORAGE_KEY)); } catch { return; }
    if (!stored || !stored.done) return;
    running.current = true;
    const write = (s: Stored) => {
      try {
        if (s.applied && s.synced) window.localStorage.removeItem(STORAGE_KEY);
        else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      } catch { /* sem armazenamento */ }
    };
    void (async () => {
      let s = stored!;
      const a = s.answers;
      if (!s.applied) {
        try {
          const grows = await api<GrowSummary[]>("/grows");
          if (!grows.some(g => g.status === "active")) {
            const type = a.growType ?? "indoor";
            const grow = await api<GrowResponse>("/grows", { method: "POST", body: { name: growName(type), grow_type: type, start_date: todayLocalDate() } });
            await api("/plants", { method: "POST", body: {
              display_name: "Minha planta", strain_name: "", strain_type: a.strainType ?? "unknown", seed_type: "unknown", genetics: null,
              grow_id: grow.id, germination_date: a.startDate ?? null, current_phase: "unknown",
            } });
            await Promise.all([client.invalidateQueries({ queryKey: ["grows"] }), client.invalidateQueries({ queryKey: ["plants"] })]);
          }
          s = { ...s, applied: true };
          write(s);
        } catch { running.current = false; return; /* tenta de novo na próxima abertura */ }
      }
      if (!s.synced) {
        const body = onboardingBody(a);
        try {
          if (!Object.keys(body).length) s = { ...s, synced: true };
          else {
            const saved = await api<unknown>("/users/me", { method: "PATCH", body });
            // Até o deploy, o backend ignora os campos sem erro: só conta como gravado se eles voltarem iguais.
            if (onboardingSaved(body as Record<string, string>, saved)) {
              s = { ...s, synced: true };
              await client.invalidateQueries({ queryKey: ["me"] });
            }
          }
        } catch (e) {
          // 422 (valor fora da lista) não melhora tentando de novo; rede ou servidor fora tenta na próxima abertura.
          if (e instanceof ApiError && e.response.status === 422) s = { ...s, synced: true };
        }
        write(s);
      }
    })();
  }, [me.data, client]);

  return null;
}
