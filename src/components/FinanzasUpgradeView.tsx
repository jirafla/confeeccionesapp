import Link from "next/link";
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Crown,
  Factory,
  FileSpreadsheet,
  MessageCircle,
  Receipt,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  FINANZAS_PREMIUM_BENEFICIOS,
  getSoporteWhatsAppUrl,
} from "@/lib/planes";

const ICON_MAP = {
  ganancias: TrendingUp,
  flujo: BarChart3,
  cobros: Wallet,
  pagos: Factory,
  gastos: Receipt,
  excel: FileSpreadsheet,
} as const;

export default function FinanzasUpgradeView({
  empresaNombre,
  empresaId,
  estaVencido = false,
}: {
  empresaNombre: string;
  empresaId: string;
  estaVencido?: boolean;
}) {
  const whatsappUrl = getSoporteWhatsAppUrl({
    empresaNombre,
    empresaId,
    motivo: "Activar módulo de Finanzas (Plan Premium Mensual / Anual)",
  });

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500">
      {/* HERO */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-white p-6 sm:p-10 shadow-lg">
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/30">
              <Crown className="w-3.5 h-3.5" />
              {estaVencido
                ? "Plan Premium vencido"
                : "Exclusivo Plan Premium"}
            </span>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-blue-100">
              <CalendarClock className="w-3.5 h-3.5" />
              Modalidad Mensual o Anual
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
            Control de finanzas con tu Plan Premium
          </h1>
          <p className="text-sm sm:text-base text-blue-100/90 leading-relaxed">
            Obtén el resumen real de ganancias de tu taller, controla los cobros a clientes,
            administra cuentas por pagar a satélites, registra gastos operativos y exporta
            tu contabilidad a Excel en un clic.
          </p>

          {estaVencido && (
            <div className="rounded-2xl bg-amber-500/15 border border-amber-300/30 px-4 py-3 text-xs sm:text-sm text-amber-100">
              Tu suscripción Premium venció y la cuenta pasó automáticamente a{" "}
              <strong>Plan Free</strong>. Todos tus datos históricos siguen guardados y se
              desbloquearán al instante cuando renueves.
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm px-6 py-3 rounded-xl shadow-md transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Activar Plan Premium por WhatsApp</span>
            </a>
            <Link
              href="/configuracion?tab=plan"
              className="min-h-[48px] inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white font-semibold text-sm px-5 py-3 rounded-xl border border-white/15 transition-colors"
            >
              Ver detalles de mi plan
            </Link>
          </div>
        </div>
      </section>

      {/* GRID DE BENEFICIOS */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-black text-slate-900">
            ¿Qué incluye el módulo Finanzas en Premium?
          </h2>
          <span className="text-xs font-semibold text-slate-500 hidden sm:inline">
            Todo conectado con tus órdenes y lotes
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {FINANZAS_PREMIUM_BENEFICIOS.map((item) => {
            const Icon = ICON_MAP[item.id];
            return (
              <div
                key={item.id}
                className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-slate-900">
                    {item.titulo}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* COMPARATIVA MENSUAL / ANUAL + OTROS BENEFICIOS */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
          <span className="inline-block text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full">
            Plan Mensual
          </span>
          <h3 className="text-lg font-black text-slate-900">
            Flexibilidad mes a mes
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Ideal para empezar a controlar la rentabilidad de tus próximas producciones
            sin compromisos largos.
          </p>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-700 pt-1">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Finanzas completas + órdenes, referencias, talleres y clientes ilimitados</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Equipo con múltiples usuarios y control de roles</span>
            </li>
          </ul>
        </div>

        <div className="bg-gradient-to-br from-indigo-50/80 to-white p-5 sm:p-6 rounded-2xl border border-indigo-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-block text-xs font-bold text-indigo-700 bg-indigo-100 px-2.5 py-1 rounded-full">
              Plan Anual
            </span>
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
              Recomendado
            </span>
          </div>
          <h3 className="text-lg font-black text-slate-900">
            Tranquilidad todo el año para tu taller
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Asegura continuidad total durante todas tus temporadas y colecciones con
            activación remota inmediata.
          </p>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-700 pt-1">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Todos los módulos ilimitados + soporte prioritario</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Histórico financiero anual sin interrupciones</span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
