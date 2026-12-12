import type { Metadata } from "next";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = { title: "Confirmar e-mail" };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/confirmar-email">) {
  const { email, plano, periodo } = await searchParams;
  const planKey = typeof plano === "string" && ["jardineiro", "cultivador", "grower_pro"].includes(plano) ? plano : "";
  const period = periodo === "yearly" ? "yearly" : "monthly";
  return <VerifyForm email={typeof email === "string" ? email : ""} planKey={planKey} period={period} />;
}
