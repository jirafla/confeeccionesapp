import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verificarLimiteCreacion } from "@/lib/plan-guard";
import PlanUpgradeBanner from "@/components/PlanUpgradeBanner";
import NuevaReferenciaForm from "./NuevaReferenciaForm";

export default async function NuevaReferenciaPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const { empresa } = await requireAuth();
  const params = await searchParams;
  const limiteCheck = await verificarLimiteCreacion(empresa, "REFERENCIA");

  if (!limiteCheck.permitido) {
    return (
      <div className="max-w-3xl mx-auto space-y-5 animate-in fade-in duration-500">
        <div className="flex items-center gap-3">
          <Link
            href="/referencias"
            title="Volver a referencias"
            aria-label="Volver a referencias"
            className="p-2 -ml-1.5 rounded-xl text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 inline-flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Nueva Referencia
          </h1>
        </div>

        <PlanUpgradeBanner
          recurso="REFERENCIA"
          usoActual={limiteCheck.usoActual}
          limite={limiteCheck.limite}
          empresaNombre={empresa.nombre}
          empresaId={empresa.id}
          estaVencido={limiteCheck.planInfo.estaVencido}
          backHref="/referencias"
          backLabel="Volver a referencias"
        />
      </div>
    );
  }

  const clientes = await prisma.cliente.findMany({
    where: { empresaId: empresa.id },
    select: { id: true, nombre: true },
    orderBy: { nombre: "asc" },
  });

  const initialEstado =
    params.estado === "APROBADA" ? "APROBADA" : "POR_APROBACION";

  return (
    <NuevaReferenciaForm clientes={clientes} initialEstado={initialEstado} />
  );
}
