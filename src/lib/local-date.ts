/**
 * Datas sem hora da API ("2026-12-28": germinação, floração, colheita). `new Date()` as lê como meia-noite em UTC, que no
 * Brasil ainda é o dia anterior. Aqui elas valem o dia escrito, no fuso de quem vê; data com hora passa sem mudança.
 */
export function localDay(iso?: string | null): string | null {
  if (!iso) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00` : iso;
}

/** "28/12"; null sem data ou com data inválida. */
export function ddmm(iso?: string | null): string | null {
  const local = localDay(iso);
  const d = local ? new Date(local) : null;
  return d && Number.isFinite(d.getTime()) ? `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}` : null;
}
