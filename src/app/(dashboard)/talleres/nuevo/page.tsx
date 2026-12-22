import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { verificarLimiteCreacion } from "@/lib/plan-guard";
import PlanUpgradeBanner from "@/components/PlanUpgradeBanner";
import NuevoTallerForm from "./NuevoTallerForm";

export default async function NuevoTaller() {
  const { empresa } = await requireAuth();
  const limiteCheck = await verificarLimiteCreacion(empresa, "TALLER");

  if (!limiteCheck.permitido) {
    return (
      <div className="max-w-3xl mx-auto space-y-5 animate-in fade-in duration-500">
        <div className="flex items-center gap-3">
          <Link
            href="/talleres"
            title="Volver a talleres"
            aria-label="Volver a talleres"
            className="p-2 -ml-1.5 rounded-xl text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 inline-flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Registrar Taller
          </h1>
        </div>

        <PlanUpgradeBanner
          recurso="TALLER"
          usoActual={limiteCheck.usoActual}
          limite={limiteCheck.limite}
          empresaNombre={empresa.nombre}
          empresaId={empresa.id}
          estaVencido={limiteCheck.planInfo.estaVencido}
          backHref="/talleres"
          backLabel="Volver a talleres"
        />
      </div>
    );
  }

  return <NuevoTallerForm />;
}
