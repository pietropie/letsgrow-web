/**
 * Lista do campo Variedade (UX item 34). Regras puras: tests/strainList.test.cjs.
 * A lista completa vem de uma vez (GET /strains/search sem q) e é filtrada aqui; os apelidos não vêm nela, então a busca
 * da API entra como complemento (`extra`).
 */
export type StrainItem = {
  id: string; name: string; slug?: string | null;
  strain_type: string | null; genetics: string | null;
  /** URL temporária: muda a cada resposta, nunca serve de chave. */
  image_url?: string | null;
};
export type StrainOption =
  | { kind: "unknown"; key: string }
  | { kind: "strain"; key: string; strain: StrainItem }
  | { kind: "custom"; key: string; name: string };

/** Sem acento, sem diferença de maiúsculas e com um espaço só. */
export const strainKey = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export function findStrain(list: StrainItem[] | undefined, name: string): StrainItem | null {
  const key = strainKey(name);
  return (key && list?.find(s => strainKey(s.name) === key)) || null;
}

/** Nome igual primeiro, depois os que começam com o texto, depois os outros; em cada grupo, de A a Z. */
export function filterStrains(list: StrainItem[], query: string, extra: StrainItem[] = []): StrainItem[] {
  const key = strainKey(query);
  if (!key) return list;
  const rank = (s: StrainItem) => { const n = strainKey(s.name); return n === key ? 0 : n.startsWith(key) ? 1 : 2; };
  const found = list.filter(s => strainKey(s.name).includes(key));
  const seen = new Set(found.map(s => s.id));
  // O item da lista já carregada vale mais que o da busca: a imagem dele já pode estar na tela.
  for (const e of extra) if (!seen.has(e.id)) { seen.add(e.id); found.push(list.find(s => s.id === e.id) ?? e); }
  return found.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "pt-BR"));
}

/** O que o menu mostra: "Não sei" e a lista toda sem texto; com texto, os encontrados e "Usar "x" como escrito". */
export function strainMenu(list: StrainItem[], query: string, extra: StrainItem[] = []): { heading: string; options: StrainOption[] } {
  const text = query.trim();
  const found = filterStrains(list, text, extra);
  const options: StrainOption[] = found.map(strain => ({ kind: "strain", key: strain.id, strain }));
  if (!text) return { heading: "Variedades de A a Z", options: [{ kind: "unknown", key: "unknown" }, ...options] };
  if (!findStrain(found, text)) options.push({ kind: "custom", key: "custom", name: text });
  return { heading: found.length === 0 ? "Nenhuma encontrada" : found.length === 1 ? "1 encontrada" : `${found.length} encontradas`, options };
}

const GENETICS: Record<string, string> = { indica: "Indica", sativa: "Sativa", hybrid: "Híbrida" };
/** "Indica"; o tipo só aparece quando é automática (na ficha, "photo" também é o valor de quando ela não diz nada). */
export function strainLine(s: Pick<StrainItem, "genetics" | "strain_type">): string {
  return [s.genetics ? GENETICS[s.genetics] : null, s.strain_type === "auto" ? "Automática" : null].filter(Boolean).join(" · ");
}

/** O tipo sugerido pela variedade; null quando ela não é da lista ou não informa. */
export function suggestedType(s: Pick<StrainItem, "strain_type"> | null): "photo" | "auto" | null {
  return s?.strain_type === "photo" || s?.strain_type === "auto" ? s.strain_type : null;
}
