"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog, FormError } from "@/components/ui";
import { api } from "@/lib/api";
import { useInvalidateDiary } from "@/lib/hooks";
import { routes } from "@/lib/routes";
import { getErrorMessage } from "@/shared/lib/errors";

/** "Arquivar planta?" (UX item 34, A7): a confirmação de sempre, agora aberta pela ficha em vez da edição. */
export function ArchivePlant({ plantId, open, onClose }: { plantId: string; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const invalidate = useInvalidateDiary();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function archive() {
    if (busy) return;
    setBusy(true); setError("");
    try { await api(`/plants/${plantId}`, { method: "DELETE" }); await invalidate([plantId]); router.replace(routes.plants()); }
    catch (err) { setError(getErrorMessage(err, "Não foi possível arquivar. Tente novamente.")); }
    finally { setBusy(false); }
  }
  return (
    <ConfirmDialog open={open} title="Arquivar planta?" message="A planta sai do acompanhamento atual. O histórico continua disponível em Plantas arquivadas."
      confirm={busy ? "Arquivando…" : "Arquivar"} destructive busy={busy} onConfirm={() => void archive()} onCancel={() => { setError(""); onClose(); }}>
      <FormError message={error} />
    </ConfirmDialog>
  );
}
