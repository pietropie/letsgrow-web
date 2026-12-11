"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Onboarding } from "@/components/onboarding/onboarding";

/**
 * Começar (UX item 31): o onboarding animado vem antes do cadastro. Repassa ?plano=&periodo= vindos da landing para
 * Criar conta e Entrar, sem mexer no fluxo deles.
 */
export default function StartPage() {
  return <Suspense><Start /></Suspense>;
}

function Start() {
  const params = useSearchParams();
  return <Onboarding plano={params.get("plano")} periodo={params.get("periodo")} />;
}
