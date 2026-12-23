import { prisma } from "@/lib/prisma";
import { getRoleInfo } from "@/lib/permissions";
import { verificarLimiteCreacion } from "@/lib/plan-guard";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import BrandMark from "@/components/BrandMark";
import AceptarInvitacionForm from "./AceptarInvitacionForm";

export default async function InvitacionPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const invitacion = await prisma.invitacion.findUnique({
    where: { token },
    include: { empresa: true },
  });

  const expirada = invitacion ? invitacion.expiresAt < new Date() : false;
  const invalida = !invitacion || invitacion.estado !== "PENDIENTE" || expirada;

  const limitePlan =
    invitacion && !invalida
      ? await verificarLimiteCreacion(invitacion.empresa, "USUARIO")
      : null;
  const bloqueadaPorPlan = Boolean(limitePlan && !limitePlan.permitido);

  if (invalida || bloqueadaPorPlan) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.07),_transparent_55%)] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white p-8 rounded-2xl border border-slate-200/80 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.1)] text-center space-y-4">
          <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
            Invitación no disponible
          </h1>
          <p className="text-sm text-slate-500">
            {bloqueadaPorPlan
              ? "Esta empresa se encuentra en Plan Free (máximo 1 usuario). El administrador debe activar Plan Premium para invitar colaboradores."
              : expirada
              ? "Este enlace de invitación ha expirado."
              : "Este enlace ya fue utilizado o fue cancelado por el administrador."}
          </p>
          <Link
            href="/login"
            className="inline-block w-full bg-blue-600 text-white font-bold py-2.5 rounded-xl hover:bg-blue-700 transition-colors text-sm"
          >
            Ir a Iniciar Sesión
          </Link>
        </div>
      </div>
    );
  }

  if (!invitacion) return null;

  const roleInfo = getRoleInfo(invitacion.rol);

  return (
    <div className="min-h-screen bg-[#F8FAFC] bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.07),_transparent_55%)] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.1)]">
        <div className="flex flex-col items-center gap-2 mb-5">
          <BrandMark size="lg" />
          <span className="text-xs font-extrabold tracking-tight text-slate-700">
            Confección
          </span>
        </div>

        <div className="text-center mb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-1">
            Invitación de Equipo
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Únete a {invitacion.empresa.nombre}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Configura tu contraseña para ingresar al sistema
          </p>
        </div>

        <AceptarInvitacionForm
          token={invitacion.token}
          email={invitacion.email}
          nombreInicial={invitacion.nombre || ""}
          empresaNombre={invitacion.empresa.nombre}
          rolLabel={roleInfo.label}
          rolBadge={roleInfo.badge}
          rolDescription={roleInfo.description}
        />
      </div>
    </div>
  );
}
