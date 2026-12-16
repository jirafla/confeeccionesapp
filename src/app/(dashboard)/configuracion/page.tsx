import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  Building2,
  Users,
  ShieldCheck,
  KeyRound,
  Crown,
  CheckCircle2,
  MessageCircle,
  CalendarClock,
  Sparkles,
} from "lucide-react";
import UpdateEmpresaForm from "./UpdateEmpresaForm";
import {
  InvitarColaboradorModal,
  InvitacionesPendientesList,
} from "./InvitarColaboradorForm";
import EquipoList from "./EquipoList";
import CambiarPasswordForm from "./CambiarPasswordForm";
import ConfiguracionTabs from "./ConfiguracionTabs";
import { canManageUsers, getRoleInfo } from "@/lib/permissions";
import {
  PLAN_FREE_LIMITS,
  PLAN_PREMIUM_BENEFICIOS_GENERALES,
  getPlanEfectivo,
  getSoporteWhatsAppUrl,
} from "@/lib/planes";
import { getUsoActualEmpresa } from "@/lib/plan-guard";
import PlanUpgradeBanner from "@/components/PlanUpgradeBanner";

const fmtFecha = (d: Date) =>
  d.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export default async function Configuracion({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { user, empresa } = await requireAuth();
  const params = await searchParams;
  const initialTab =
    params.tab === "equipo"
      ? "equipo"
      : params.tab === "plan"
      ? "plan"
      : params.tab === "seguridad"
      ? "seguridad"
      : "empresa";

  const esAdmin = canManageUsers(user.rol);
  const myRole = getRoleInfo(user.rol);
  const planInfo = getPlanEfectivo(empresa);
  const esPlanPremium = planInfo.planEfectivo === "PREMIUM";

  const [usuarios, invitacionesPendientes, uso] = await Promise.all([
    prisma.usuario.findMany({
      where: { empresaId: empresa.id },
      orderBy: { createdAt: "asc" },
    }),
    esAdmin && esPlanPremium
      ? prisma.invitacion.findMany({
          where: {
            empresaId: empresa.id,
            estado: "PENDIENTE",
            expiresAt: { gt: new Date() },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    getUsoActualEmpresa(empresa.id),
  ]);

  const whatsappUpgradeUrl = getSoporteWhatsAppUrl({
    empresaNombre: empresa.nombre,
    empresaId: empresa.id,
    motivo: esPlanPremium
      ? "Consulta o renovación de Plan Premium"
      : planInfo.estaVencido
      ? "Renovar Plan Premium (vencido)"
      : "Activar Plan Premium (Mensual o Anual)",
  });

  const metricasUso = [
    {
      label: "Órdenes este mes",
      usado: uso.ordenesMesActual,
      limite: PLAN_FREE_LIMITS.ordenesPorMes,
    },
    {
      label: "Referencias",
      usado: uso.totalReferencias,
      limite: PLAN_FREE_LIMITS.referencias,
    },
    {
      label: "Talleres",
      usado: uso.totalTalleres,
      limite: PLAN_FREE_LIMITS.talleres,
    },
    {
      label: "Clientes",
      usado: uso.totalClientes,
      limite: PLAN_FREE_LIMITS.clientes,
    },
    {
      label: "Usuarios en equipo",
      usado: uso.totalUsuarios,
      limite: PLAN_FREE_LIMITS.usuarios,
    },
  ];

  const empresaContent = (
    <section className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200/80 space-y-5">
      <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
        <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
          <Building2 className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h2 className="font-bold text-slate-900">Datos de la Empresa</h2>
          <p className="text-xs text-slate-500">Información general de la organización</p>
        </div>
      </div>

      {esAdmin ? (
        <UpdateEmpresaForm empresa={empresa} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-xl border border-slate-100">
          <div>
            <span className="text-xs font-bold uppercase text-slate-400 block mb-0.5">
              Nombre
            </span>
            <span className="font-semibold text-slate-900">{empresa.nombre}</span>
          </div>
          <div>
            <span className="text-xs font-bold uppercase text-slate-400 block mb-0.5">
              NIT / Documento
            </span>
            <span className="font-semibold text-slate-900">
              {empresa.nit || "No registrado"}
            </span>
          </div>
        </div>
      )}
    </section>
  );

  const equipoContent = (
    <div className="space-y-5">
      {!esPlanPremium && (
        <PlanUpgradeBanner
          recurso="USUARIO"
          usoActual={uso.totalUsuarios}
          limite={PLAN_FREE_LIMITS.usuarios}
          empresaNombre={empresa.nombre}
          empresaId={empresa.id}
          estaVencido={planInfo.estaVencido}
          compact
        />
      )}

      <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-slate-900 truncate">Miembros del Equipo</h2>
                <span className="text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                  {usuarios.length}
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-snug">
                Colaboradores con acceso activo a {empresa.nombre}
              </p>
            </div>
          </div>

          {esAdmin && esPlanPremium && (
            <InvitarColaboradorModal empresaNombre={empresa.nombre} />
          )}
        </div>

        <EquipoList
          usuarios={usuarios}
          currentUserId={user.id}
          esAdmin={esAdmin}
        />
      </section>

      {esAdmin && esPlanPremium && (
        <InvitacionesPendientesList
          invitacionesPendientes={invitacionesPendientes}
          empresaNombre={empresa.nombre}
        />
      )}
    </div>
  );

  const planContent = (
    <div className="space-y-5">
      {/* TARJETA DE ESTADO DEL PLAN */}
      <section
        className={`rounded-2xl shadow-sm border overflow-hidden ${
          esPlanPremium
            ? "bg-white border-emerald-200/80"
            : "bg-white border-slate-200/80"
        }`}
      >
        <div
          className={`p-5 sm:p-6 ${
            esPlanPremium
              ? "bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white"
              : "bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-white"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                    esPlanPremium
                      ? "bg-emerald-400/20 text-emerald-100 ring-1 ring-emerald-300/30"
                      : "bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/30"
                  }`}
                >
                  <Crown className="w-3.5 h-3.5" />
                  {planInfo.planDetalleLabel}
                </span>
                {esPlanPremium && planInfo.venceEn && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/10 text-white/90">
                    <CalendarClock className="w-3.5 h-3.5" />
                    Vence: {fmtFecha(planInfo.venceEn)}
                    {planInfo.diasRestantes !== null &&
                      ` (${planInfo.diasRestantes} ${
                        planInfo.diasRestantes === 1 ? "día" : "días"
                      })`}
                  </span>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                {esPlanPremium
                  ? "Tienes acceso total sin límites"
                  : planInfo.estaVencido
                  ? "Tu Plan Premium ha vencido"
                  : "Estás en el Plan Free de prueba"}
              </h2>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-xl">
                {esPlanPremium
                  ? "Disfrutas de órdenes, referencias, talleres y clientes ilimitados, equipo multiusuario y módulo completo de Finanzas."
                  : planInfo.estaVencido
                  ? "Tus registros históricos siguen intactos. Renueva tu plan Mensual o Anual para desbloquear creaciones ilimitadas y Finanzas."
                  : "Ideal para probar la plataforma con 1 orden al mes, 5 referencias, 10 talleres y 1 cliente. Activa Premium cuando quieras escalar."}
              </p>
            </div>

            <a
              href={whatsappUpgradeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm px-5 py-2.5 rounded-xl shadow-sm transition-colors shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              <span>
                {esPlanPremium
                  ? "Soporte / Renovación"
                  : "Activar Plan Premium por WhatsApp"}
              </span>
            </a>
          </div>
        </div>

        {/* CONSUMO ACTUAL */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              Consumo de tu cuenta
            </h3>
            <span className="text-xs font-medium text-slate-500">
              ID comercio:{" "}
              <code className="font-mono text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                {empresa.id}
              </code>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {metricasUso.map((m) => {
              const pct = esPlanPremium
                ? 100
                : Math.min(100, Math.round((m.usado / m.limite) * 100));
              const alcanzado = !esPlanPremium && m.usado >= m.limite;
              return (
                <div
                  key={m.label}
                  className={`p-3.5 rounded-xl border ${
                    alcanzado
                      ? "bg-amber-50/70 border-amber-200"
                      : "bg-slate-50/80 border-slate-200/70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-600">
                      {m.label}
                    </span>
                    <span
                      className={`text-xs font-black ${
                        alcanzado ? "text-amber-800" : "text-slate-900"
                      }`}
                    >
                      {esPlanPremium ? `${m.usado} · Ilimitado` : `${m.usado} / ${m.limite}`}
                    </span>
                  </div>
                  {!esPlanPremium && (
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-2">
                      <div
                        className={`h-full rounded-full ${
                          alcanzado ? "bg-amber-500" : "bg-blue-600"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}

            <div
              className={`p-3.5 rounded-xl border ${
                esPlanPremium
                  ? "bg-emerald-50/60 border-emerald-200"
                  : "bg-slate-50/80 border-slate-200/70"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  Módulo de Finanzas
                </span>
                <span
                  className={`text-xs font-black px-2 py-0.5 rounded-full ${
                    esPlanPremium
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {esPlanPremium ? "Incluido" : "Solo Premium"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                {esPlanPremium
                  ? "Ganancias, cobros, pagos y gastos activos."
                  : "Control de ganancias y flujo de caja."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* BENEFICIOS PLAN PREMIUM */}
      {!esPlanPremium && (
        <section className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200/80 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">
                ¿Qué desbloqueas con el Plan Premium (Mensual o Anual)?
              </h3>
              <p className="text-xs text-slate-500">
                Activación remota inmediata sin perder órdenes, talleres ni clientes previos.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PLAN_PREMIUM_BENEFICIOS_GENERALES.map((b) => (
              <div
                key={b}
                className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-100"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="text-xs sm:text-sm font-medium text-slate-700 leading-snug">
                  {b}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );

  const seguridadContent = (
    <section className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200/80 space-y-5">
      <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
        <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
          <KeyRound className="w-5 h-5 text-amber-600" />
        </div>
        <div>
          <h2 className="font-bold text-slate-900">Seguridad de tu Cuenta</h2>
          <p className="text-xs text-slate-500">
            Administra tu contraseña personal de acceso
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-sm font-bold text-slate-700 uppercase shrink-0">
            {(user.nombre || user.email).charAt(0)}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 truncate">
              {user.nombre || user.email}
            </p>
            {user.nombre && (
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
            )}
          </div>
        </div>
        <span className={`px-2.5 py-1 text-[11px] font-bold rounded-full shrink-0 ${myRole.badge}`}>
          {myRole.label}
        </span>
      </div>

      <CambiarPasswordForm />
    </section>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Configuración
          </h1>
          <p className="text-sm text-slate-500">
            Administra tu empresa, equipo, plan y seguridad de acceso.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start sm:self-auto bg-white px-3.5 py-2 rounded-xl border border-slate-200/80 shadow-xs">
          <ShieldCheck className="w-4 h-4 text-blue-600" />
          <span className="text-xs font-medium text-slate-500">Tu rol:</span>
          <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${myRole.badge}`}>
            {myRole.label}
          </span>
        </div>
      </div>

      <ConfiguracionTabs
        empresaContent={empresaContent}
        equipoContent={equipoContent}
        planContent={planContent}
        seguridadContent={seguridadContent}
        totalUsuarios={usuarios.length}
        totalInvitaciones={invitacionesPendientes.length}
        esPlanPremium={esPlanPremium}
        initialTab={initialTab}
      />
    </div>
  );
}
