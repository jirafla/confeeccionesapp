"use client";

import { useState } from "react";
import Link from "next/link";
import { Calendar, Search, X, Layers, Clock, Banknote, CheckCircle2 } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import PagosLoteModal, { AbonoItem } from "@/components/PagosLoteModal";
import { getEstadoFechaLote } from "@/lib/talleres";

export type TallerAsignacionCard = {
  id: string;
  ordenId: string;
  ordenHref: string;
  ordenNombre: string;
  prendaNombre: string | null;
  clienteNombre: string;
  fechaEnvio: string;
  fechaEntregaEsperada: string | null;
  estadoLote: string;
  estadoPago: string;
  esReproceso: boolean;
  cantidadAsignada: number;
  cantidadBuena: number;
  mermas: number;
  unidadesPagables: number;
  descuentoReproceso: number;
  totalNeto: number;
  totalAbonado: number;
  saldoPendiente: number;
  abonos: AbonoItem[];
};

type FiltroTab = "TODAS" | "EN_TALLER" | "POR_PAGAR" | "PAGADAS";

const fmtDinero = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

export default function TallerAsignacionesClient({
  asignaciones,
  mostrarPrecios,
  permiteEliminar,
}: {
  asignaciones: TallerAsignacionCard[];
  mostrarPrecios: boolean;
  permiteEliminar: boolean;
}) {
  const [tab, setTab] = useState<FiltroTab>("TODAS");
  const [query, setQuery] = useState("");

  const qNorm = query.trim().toLowerCase();

  const filtradas = asignaciones.filter((a) => {
    if (tab === "EN_TALLER" && a.estadoLote !== "ASIGNADO") return false;
    if (tab === "POR_PAGAR" && !(a.saldoPendiente > 0.01)) return false;
    if (
      tab === "PAGADAS" &&
      !(a.totalNeto > 0 && a.saldoPendiente <= 0.01)
    ) {
      return false;
    }

    if (!qNorm) return true;
    return (
      a.ordenNombre.toLowerCase().includes(qNorm) ||
      (a.prendaNombre && a.prendaNombre.toLowerCase().includes(qNorm)) ||
      a.clienteNombre.toLowerCase().includes(qNorm) ||
      a.estadoLote.toLowerCase().includes(qNorm)
    );
  });

  const tabs: { id: FiltroTab; label: string; count: number; icon: typeof Layers }[] = [
    { id: "TODAS", label: "Todas", count: asignaciones.length, icon: Layers },
    {
      id: "EN_TALLER",
      label: "En taller",
      count: asignaciones.filter((a) => a.estadoLote === "ASIGNADO").length,
      icon: Clock,
    },
    ...(mostrarPrecios
      ? [
          {
            id: "POR_PAGAR" as const,
            label: "Por pagar",
            count: asignaciones.filter((a) => a.saldoPendiente > 0.01).length,
            icon: Banknote,
          },
          {
            id: "PAGADAS" as const,
            label: "Pagadas",
            count: asignaciones.filter(
              (a) => a.totalNeto > 0 && a.saldoPendiente <= 0.01
            ).length,
            icon: CheckCircle2,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64 shrink-0">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="w-4 h-4 text-slate-400" />
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar orden, prenda o cliente..."
            className="w-full min-h-[40px] pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpiar búsqueda"
              className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {filtradas.length === 0 ? (
        <EmptyState
          icon="lotes"
          title="No hay asignaciones"
          description={
            qNorm || tab !== "TODAS"
              ? "No hay lotes que coincidan con el filtro seleccionado."
              : "Este taller aún no tiene piezas asignadas."
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:gap-4">
          {filtradas.map((asig) => {
            const estadoFecha = getEstadoFechaLote(
              asig.fechaEntregaEsperada,
              asig.estadoLote
            );
            const recibido = asig.estadoLote === "ENTREGADO";
            const fechaEnvioFmt = new Date(asig.fechaEnvio).toLocaleDateString(
              "es-CO",
              { day: "2-digit", month: "short" }
            );

            return (
              <div
                key={asig.id}
                className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200/80 hover:border-blue-300 transition-all"
              >
                <Link href={asig.ordenHref} className="block group">
                  <div className="flex justify-between items-start gap-2 mb-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1 min-w-0">
                        <span
                          className="text-sm sm:text-base font-black text-slate-900 group-hover:text-blue-600 transition-colors truncate"
                          title={asig.ordenNombre}
                        >
                          {asig.ordenNombre}
                        </span>
                        {asig.prendaNombre && (
                          <span className="text-xs font-medium text-slate-400 truncate">
                            ({asig.prendaNombre})
                          </span>
                        )}
                        <span className="text-slate-300 shrink-0">•</span>
                        <span className="text-xs sm:text-sm font-medium text-slate-500 truncate">
                          {asig.clienteNombre}
                        </span>
                        {asig.esReproceso && (
                          <span className="text-[10px] font-bold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0">
                            Reproceso
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-1.5">
                        <p className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          Envío: {fechaEnvioFmt}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold border ${estadoFecha.badgeClass}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${estadoFecha.dotClass}`}
                          />
                          {estadoFecha.label}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 text-[11px] font-bold uppercase rounded-full shrink-0 ${
                        recibido
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                          : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                      }`}
                    >
                      {recibido ? "Recibido" : "En taller"}
                    </span>
                  </div>
                </Link>

                <div className="flex flex-wrap items-center justify-between gap-4 mt-3 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap gap-5 sm:gap-6">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-400 mb-0.5">
                        Asignadas
                      </p>
                      <p className="font-bold text-slate-900 text-sm">
                        {asig.cantidadAsignada} uds
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-400 mb-0.5">
                        Entregadas
                      </p>
                      <p className="font-bold text-slate-900 text-sm">
                        {recibido ? `${asig.cantidadBuena} uds` : "--"}
                      </p>
                    </div>
                    {asig.mermas > 0 && (
                      <div>
                        <p className="text-[10px] uppercase font-bold text-rose-500 mb-0.5">
                          Mermas
                        </p>
                        <p className="font-bold text-rose-600 text-sm">
                          {asig.mermas} uds
                        </p>
                      </div>
                    )}
                    {mostrarPrecios && (
                      <>
                        <div>
                          <p className="text-[10px] uppercase font-bold text-slate-400 mb-0.5">
                            Total Neto
                          </p>
                          <p className="font-bold text-indigo-600 text-sm">
                            {fmtDinero(asig.totalNeto)}
                          </p>
                        </div>
                        {asig.totalAbonado > 0 && (
                          <div>
                            <p className="text-[10px] uppercase font-bold text-emerald-600 mb-0.5">
                              Abonado
                            </p>
                            <p className="font-bold text-emerald-700 text-sm">
                              {fmtDinero(asig.totalAbonado)}
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {mostrarPrecios && (
                    <PagosLoteModal
                      asignacionId={asig.id}
                      titulo={`Orden ${asig.ordenNombre}`}
                      subtitulo={`${asig.unidadesPagables} uds pagables`}
                      totalNeto={asig.totalNeto}
                      totalAbonado={asig.totalAbonado}
                      saldoPendiente={asig.saldoPendiente}
                      estadoPago={asig.estadoPago}
                      abonos={asig.abonos}
                      permiteEliminar={permiteEliminar}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
