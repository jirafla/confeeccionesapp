import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verificarLimiteCreacion } from "@/lib/plan-guard";
import PlanUpgradeBanner from "@/components/PlanUpgradeBanner";
import NuevaOrdenForm from "./NuevaOrdenForm";

export default async function NuevaOrdenPage({
  searchParams,
}: {
  searchParams: Promise<{ referenciaId?: string }>;
}) {
  const { empresa } = await requireAuth();
  const params = await searchParams;

  const limiteCheck = await verificarLimiteCreacion(empresa, "ORDEN");
  if (!limiteCheck.permitido) {
    return (
      <div className="max-w-3xl mx-auto space-y-5 animate-in fade-in duration-500">
        <div className="flex items-center gap-3">
          <Link
            href="/ordenes"
            className="p-1.5 -ml-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline text-sm font-medium">Volver</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Nueva Orden
          </h1>
        </div>

        <PlanUpgradeBanner
          recurso="ORDEN"
          usoActual={limiteCheck.usoActual}
          limite={limiteCheck.limite}
          empresaNombre={empresa.nombre}
          empresaId={empresa.id}
          estaVencido={limiteCheck.planInfo.estaVencido}
          backHref="/ordenes"
          backLabel="Volver a órdenes"
        />
      </div>
    );
  }

  const clientesPromise = prisma.cliente.findMany({
    where: { empresaId: empresa.id },
    orderBy: { nombre: "asc" },
  });
  const referenciasPromise = prisma.referencia.findMany({
    where: { empresaId: empresa.id },
    orderBy: { codigo: "asc" },
  });

  return (
    <NuevaOrdenForm
      clientesPromise={clientesPromise}
      referenciasPromise={referenciasPromise}
      initialReferenciaId={params.referenciaId || ""}
    />
  );
}
