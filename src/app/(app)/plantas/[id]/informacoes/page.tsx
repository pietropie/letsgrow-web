"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CardFooter, LgButton, LgCard } from "@/components/lg";
import { ChipField, LgField, TypeField } from "@/components/plants/plant-fields";
import { StrainField } from "@/components/plants/strain-field";
import { BackLink, Button, FormError, Spinner } from "@/components/ui";
import { usePlant, useStrains, useUpdatePlant } from "@/lib/hooks";
import { routes } from "@/lib/routes";
import { findStrain, strainKey, suggestedType } from "@/lib/strain-list";
import { phases } from "@/shared/constants/theme";
import { formatBrDate, parseBrDate } from "@/shared/lib/dates";
import { getErrorMessage } from "@/shared/lib/errors";
import { phaseOptions } from "@/shared/lib/plantFacts";
import { plantDisplayName } from "@/shared/lib/plantIdentity";
import type { PlantResponse } from "@/shared/types/api";

/** Informações da planta (UX item 34; Figma VR·W3 2522:410): também é para onde "Mudar fase" leva. Arquivar fica na ficha. */
export default function PlantInfoPage() {
  const { id } = useParams<{ id: string }>();
  const plant = usePlant(id);
  return (
    <div className="flex max-w-[676px] flex-col gap-4">
      <BackLink fallback={routes.plant(id)!} />
      <div className="flex flex-col gap-1">
        <h1 className="type-h1 text-display">Informações da planta</h1>
        {plant.data && <p className="type-text text-text-secondary">{plantDisplayName(plant.data)}</p>}
      </div>
      {plant.isPending ? <Spinner /> : plant.data ? <PlantForm key={plant.data.id} plant={plant.data} />
        : <Button secondary label="Não foi possível carregar a planta. Tentar novamente" onClick={() => void plant.refetch()} />}
    </div>
  );
}

function PlantForm({ plant: p }: { plant: PlantResponse }) {
  const router = useRouter();
  const update = useUpdatePlant(p.id);
  const [name, setName] = useState(p.display_name ?? "");
  const [strain, setStrain] = useState(p.strain_name ?? "");
  const [strainType, setStrainType] = useState<string>(p.strain_type || "unknown");
  /** Variedade para a qual a pessoa já escolheu o tipo: a sugestão não insiste. */
  const [typeFor, setTypeFor] = useState<string | null>(null);
  const [phase, setPhase] = useState(p.current_phase || "unknown");
  const [start, setStart] = useState(formatBrDate(p.germination_date));
  const [container, setContainer] = useState(p.pot_label ?? "");
  const [error, setError] = useState("");
  const strains = useStrains(!!strain);
  // Digitada igual a uma da lista, só com outra grafia: vale o nome da lista, o mesmo que o campo mostra.
  const listed = findStrain(strains.data, strain);
  const back = () => router.push(routes.plant(p.id)!);

  // Trocar a variedade não muda o tipo: só oferece o da nova, quando é outro.
  const suggestion = strainKey(strain) !== strainKey(p.strain_name ?? "") && typeFor !== strain ? suggestedType(listed) : null;

  function save(e?: FormEvent) {
    e?.preventDefault();
    if (update.isPending) return;
    const germination = parseBrDate(start);
    if (germination === "invalid") { setError("Use a data no formato DD/MM/AAAA, sem datas futuras, ou deixe em branco."); return; }
    if (!name.trim() && !strain.trim()) { setError("Informe um nome ou a variedade."); return; }
    setError("");
    update.mutate({ display_name: name.trim() || null, strain_name: listed?.name ?? strain.trim(), strain_type: strainType as "unknown", pot_label: container.trim() || null, germination_date: germination, current_phase: phase },
      { onSuccess: back, onError: err => setError(getErrorMessage(err, "Não foi possível salvar. Tente novamente.")) });
  }

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-4">
      <LgCard label="Informações da planta" className="!h-auto">
        <LgField label="Nome ou apelido" placeholder="Minha planta" value={name} onChange={e => setName(e.target.value)} />
        <StrainField value={strain} onChange={setStrain} />
        <TypeField value={strainType} onChange={v => { setStrainType(v); setTypeFor(strain); }} offer={suggestion !== strainType ? suggestion : null} />
        <ChipField label="Fase" value={phase} onChange={setPhase}
          options={phaseOptions.some(o => o.value === phase) ? phaseOptions : [...phaseOptions, { value: phase, label: phases[phase]?.label ?? phase }]} />
        <LgField label="Data inicial" placeholder="DD/MM/AAAA" value={start} onChange={e => setStart(e.target.value)} inputMode="numeric" />
        <LgField label="Recipiente" placeholder="Não informado" value={container} onChange={e => setContainer(e.target.value)} />
      </LgCard>
      <FormError message={error} />
      <CardFooter>
        <LgButton kind="secondary" label="Cancelar" onClick={back} />
        <LgButton type="submit" label={update.isPending ? "Salvando…" : "Salvar"} disabled={update.isPending} />
      </CardFooter>
    </form>
  );
}
