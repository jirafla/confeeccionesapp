import AppShell from "@/components/AppShell";
import { requireAuth } from "@/lib/auth";
import { canViewCosts, getRoleInfo } from "@/lib/permissions";
import { getPlanEfectivo, getSoporteWhatsAppUrl } from "@/lib/planes";
import { logout } from "@/app/login/actions";
import { Ban, LogOut, MessageCircle } from "lucide-react";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, empresa } = await requireAuth();
  const roleInfo = getRoleInfo(user.rol);
  const canViewFinanzas = canViewCosts(user.rol);
  const planInfo = getPlanEfectivo(empresa);

  if (planInfo.esSuspendida) {
    const whatsappUrl = getSoporteWhatsAppUrl({
      empresaNombre: empresa.nombre,
      empresaId: empresa.id,
      motivo: "Solicitar reactivación de cuenta suspendida",
    });

    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200/80 p-7 sm:p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <Ban className="w-7 h-7" />
          </div>

          <div className="space-y-1.5">
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-full">
              Acceso pausado
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              Cuenta suspendida temporalmente
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              La cuenta de <strong>{empresa.nombre}</strong> se encuentra suspendida en este
              momento. Tu información no ha sido eliminada; comunícate con soporte para
              reactivarla.
            </p>
          </div>

          <div className="space-y-2.5 pt-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-5 py-2.5 rounded-xl shadow-xs transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Contactar soporte por WhatsApp</span>
            </a>

            <form action={logout}>
              <button
                type="submit"
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Cerrar sesión</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AppShell
      empresaNombre={empresa.nombre}
      userRolLabel={roleInfo.label}
      canViewFinanzas={canViewFinanzas}
      esPlanPremium={planInfo.planEfectivo === "PREMIUM"}
    >
      {children}
    </AppShell>
  );
}
