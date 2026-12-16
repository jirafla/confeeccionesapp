import Link from "next/link";
import {
  CheckCircle2,
  Crown,
  MessageCircle,
  Sparkles,
  ArrowLeft,
  CalendarClock,
} from "lucide-react";
import {
  RecursoLimitado,
  UPGRADE_COPY_BY_RECURSO,
  getSoporteWhatsAppUrl,
} from "@/lib/planes";

export default function PlanUpgradeBanner({
  recurso,
  usoActual,
  limite,
  empresaNombre,
  empresaId,
  estaVencido = false,
  compact = false,
  backHref,
  backLabel,
}: {
  recurso: RecursoLimitado;
  usoActual: number;
  limite: number;
  empresaNombre: string;
  empresaId: string;
  estaVencido?: boolean;
  compact?: boolean;
  backHref?: string;
  backLabel?: string;
}) {
  const copy = UPGRADE_COPY_BY_RECURSO[recurso];
  const whatsappUrl = getSoporteWhatsAppUrl({
    empresaNombre,
    empresaId,
    motivo: `Límite en ${copy.recursoLabel} (${usoActual}/${limite})`,
  });

  if (compact) {
    return (
      <div className="bg-gradient-to-br from-indigo-50 via-white to-blue-50/70 border border-indigo-200/80 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                  {estaVencido ? "Plan Premium vencido" : "Plan Free · 1 usuario"}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700">
                  <Sparkles className="w-3 h-3" /> Disponible en Premium Mensual o Anual
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 leading-snug">
                {copy.titulo}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                {copy.subtitulo}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {copy.beneficios.map((b) => (
            <div
              key={b}
              className="flex items-start gap-2 bg-white/90 px-3 py-2.5 rounded-xl border border-slate-200/70"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span className="text-xs font-medium text-slate-700 leading-snug">
                {b}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-5 py-2.5 rounded-xl shadow-xs transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Activar Plan Premium por WhatsApp</span>
          </a>
          <Link
            href="/configuracion?tab=plan"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-sm px-4 py-2.5 rounded-xl transition-colors"
          >
            Ver mi plan y límites
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
      <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 p-6 sm:p-8 text-white">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/30">
            <Crown className="w-3.5 h-3.5" />
            {estaVencido
              ? "Plan Premium vencido · Modo Free"
              : `Plan Free · ${usoActual}/${limite} usados`}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/10 text-blue-100">
            <CalendarClock className="w-3.5 h-3.5" />
            Planes Mensual y Anual
          </span>
        </div>

        <h2 className="text-xl sm:text-2xl font-black tracking-tight leading-snug">
          {copy.titulo}
        </h2>
        <p className="text-sm text-blue-100/90 mt-2 max-w-2xl leading-relaxed">
          {copy.subtitulo}
        </p>
      </div>

      <div className="p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/70">
          <p className="text-xs sm:text-sm font-semibold text-amber-900">
            {copy.mensajeLimite}
          </p>
          <span className="text-xs font-black text-amber-800 bg-white px-2.5 py-1 rounded-lg border border-amber-200 shrink-0 self-start sm:self-auto">
            {usoActual} / {limite}
          </span>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
            Lo que desbloqueas al pasar a Plan Premium
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {copy.beneficios.map((b) => (
              <div
                key={b}
                className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70"
              >
                <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium text-slate-800 leading-snug">
                  {b}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-6 py-3 rounded-xl shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Activar Plan Premium por WhatsApp</span>
            </a>
            <Link
              href="/configuracion?tab=plan"
              className="min-h-[46px] inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200/80 text-slate-800 font-bold text-sm px-5 py-3 rounded-xl transition-colors"
            >
              Ver detalles de mi plan
            </Link>
          </div>

          {backHref && (
            <Link
              href={backHref}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900 px-3 py-2 rounded-xl hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{backLabel || "Volver"}</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
