"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { CardTitle, LgCard, PageHeading, Tag } from "@/components/lg";
import { UndoChange } from "@/components/plants/bobby-updates";
import { BackLink, Button, Spinner } from "@/components/ui";
import { changeTitle } from "@/lib/bobby-updates";
import { useBobbyChanges, usePlant } from "@/lib/hooks";
import { ddmm } from "@/lib/local-date";
import { routes } from "@/lib/routes";
import { dayMonthTime } from "@/shared/lib/dates";
import { plantDisplayName } from "@/shared/lib/plantIdentity";

/** Mudanças do Bobby (UX item 35; web 2529:2805, vazio 2529:1426): o que mudou na estimativa, quando e por quê. */
export default function PlantChangesPage() {
  const { id } = useParams<{ id: string }>();
  const plant = usePlant(id);
  const changes = useBobbyChanges(id);
  const [notice, setNotice] = useState("");
  const list = changes.data?.filter(c => c.field === "cycle_total_days") ?? [];
  const name = plant.data ? plantDisplayName(plant.data) : "Planta";
  return (
    <div className="flex flex-col gap-4">
      <BackLink fallback={routes.plant(id)!} />
      <PageHeading>Mudanças do Bobby</PageHeading>
      {notice && <p role="status" className="type-text text-text">{notice}</p>}
      {changes.isPending || plant.isPending ? <Spinner />
        : changes.isError || plant.isError ? <div className="max-w-[600px]"><Button secondary label="Não foi possível carregar as mudanças. Tentar novamente" onClick={() => { void changes.refetch(); if (plant.isError) void plant.refetch(); }} /></div>
          : (
            <LgCard label={`Mudanças do Bobby em ${name}`} className="!h-auto">
              <CardTitle right={list.length ? <Tag>{list.length} {list.length === 1 ? "mudança" : "mudanças"}</Tag> : undefined}>{name}</CardTitle>
              {!list.length ? (
                <div className="flex flex-col gap-1">
                  <p className="type-strong text-text-primary">Nenhuma mudança ainda.</p>
                  <p className="type-text text-text-secondary">Quando o Bobby ajustar uma estimativa desta planta, aparece aqui.</p>
                </div>
              ) : (
                <ul className="flex flex-col">
                  {list.map(c => (
                    <li key={c.id} className="flex flex-col gap-2 border-b border-stroke py-3 first:pt-0 last:border-b-0 last:pb-0">
                      <p className="type-label text-text-secondary">{dayMonthTime(c.created_at)}</p>
                      <p className="type-strong text-text-primary">{changeTitle(c)}</p>
                      <p className="type-text text-text">{c.reason}</p>
                      {c.undone_at ? <Tag>Desfeita em {ddmm(c.undone_at)}</Tag>
                        : c.origin === "person" ? <Tag>Informado por você</Tag>
                          : c.can_undo && plant.data?.is_active ? <UndoChange plantId={id} change={c} onStale={setNotice} /> : null}
                    </li>
                  ))}
                </ul>
              )}
            </LgCard>
          )}
    </div>
  );
}
