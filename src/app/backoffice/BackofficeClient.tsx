"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  History,
  Search,
} from "lucide-react";
import GestionarPlanModal, { BackofficeComercioItem } from "./GestionarPlanModal";

type FiltroEstado = "TODOS" | "PREMIUM" | "FREE" | "POR_VENCER" | "SUSPENDIDAS";

const fmtFecha = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const fmtFechaHora = (iso: string) =>
  new Date(iso).toLocaleString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

function getCicloTag(ciclo: string | null): string {
  if (ciclo === "MENSUAL") return "Mensual";
  if (ciclo === "ANUAL") return "Anual";
  if (ciclo === "INDEFINIDO") return "Indefinido";
  return "";
}

export default function BackofficeClient({
  comercios,
}: {
  comercios: BackofficeComercioItem[];
}) {
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<FiltroEstado>("TODOS");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [historialOpenId, setHistorialOpenId] = useState<string | null>(null);

  const kpis = useMemo(() => {
    let premiumActivos = 0;
    let planFree = 0;
    let porVencerOVencidos = 0;
    let suspendidas = 0;

    for (const c of comercios) {
      if (c.estadoCuenta === "SUSPENDIDA") {
        suspendidas += 1;
      } else if (c.planEfectivo === "PREMIUM") {
        premiumActivos += 1;
        if (c.diasRestantes !== null && c.diasRestantes <= 7) {
          porVencerOVencidos += 1;
        }
      } else {
        planFree += 1;
        if (c.estaVencido) {
          porVencerOVencidos += 1;
        }
      }
    }

    return {
      total: comercios.length,
      premiumActivos,
      planFree,
      alertas: porVencerOVencidos + suspendidas,
    };
  }, [comercios]);

  const comerciosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return comercios.filter((c) => {
      if (filtro === "PREMIUM" && (c.planEfectivo !== "PREMIUM" || c.estadoCuenta === "SUSPENDIDA")) {
        return false;
      }
      if (filtro === "FREE" && (c.planEfectivo !== "FREE" || c.estadoCuenta === "SUSPENDIDA")) {
        return false;
      }
      if (
        filtro === "POR_VENCER" &&
        !c.estaVencido &&
        !(c.planEfectivo === "PREMIUM" && c.diasRestantes !== null && c.diasRestantes <= 7)
      ) {
        return false;
      }
      if (filtro === "SUSPENDIDAS" && c.estadoCuenta !== "SUSPENDIDA") {
        return false;
      }

      if (!q) return true;
      return (
        c.nombre.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        (c.nit || "").toLowerCase().includes(q) ||
        (c.adminEmail || "").toLowerCase().includes(q) ||
        (c.adminNombre || "").toLowerCase().includes(q)
      );
    });
  }, [comercios, busqueda, filtro]);

  const copiarId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      toast.success("ID de comercio copiado");
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast.error("No se pudo copiar");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* HEADER */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Gestión de Comercios y Planes
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Activa planes Premium Mensual o Anual de forma remota y supervisa el uso por empresa.
        </p>
      </div>

      {/* KPIS GLOBALES */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-bold text-slate-500">Comercios totales</span>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{kpis.total}</p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-emerald-200/80 shadow-xs">
          <span className="text-xs font-bold text-emerald-700">Premium activos</span>
          <p className="text-2xl sm:text-3xl font-black text-emerald-700 mt-1">
            {kpis.premiumActivos}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-bold text-slate-500">En Plan Free</span>
          <p className="text-2xl sm:text-3xl font-black text-slate-800 mt-1">
            {kpis.planFree}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-amber-200/80 shadow-xs">
          <span className="text-xs font-bold text-amber-700">Alertas / Vencimientos</span>
          <p className="text-2xl sm:text-3xl font-black text-amber-700 mt-1">
            {kpis.alertas}
          </p>
        </div>
      </div>

      {/* BUSCADOR Y FILTROS */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar comercio por nombre, correo administrador, NIT o ID..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "TODOS", label: "Todos" },
              { id: "PREMIUM", label: "Premium" },
              { id: "FREE", label: "Plan Free" },
              { id: "POR_VENCER", label: "Por vencer / Vencidos" },
              { id: "SUSPENDIDAS", label: "Suspendidas" },
            ] as { id: FiltroEstado; label: string }[]
          ).map((f) => {
            const active = filtro === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltro(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* LISTADO DE COMERCIOS */}
      <div className="space-y-3.5">
        {comerciosFiltrados.map((c) => {
          const isHistOpen = historialOpenId === c.id;
          const esPorVencer =
            c.planEfectivo === "PREMIUM" &&
            c.diasRestantes !== null &&
            c.diasRestantes <= 7;

          return (
            <article
              key={c.id}
              className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-xs space-y-4 transition-colors ${
                c.estadoCuenta === "SUSPENDIDA"
                  ? "border-rose-200 bg-rose-50/20"
                  : c.estaVencido
                  ? "border-amber-200"
                  : "border-slate-200/80"
              }`}
            >
              {/* TOP ROW */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      c.estadoCuenta === "SUSPENDIDA"
                        ? "bg-rose-100 text-rose-600"
                        : c.planEfectivo === "PREMIUM"
                        ? "bg-emerald-50 text-emerald-600"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    <Building2 className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base sm:text-lg font-black text-slate-900 truncate">
                        {c.nombre}
                      </h2>

                      {c.estadoCuenta === "SUSPENDIDA" ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700">
                          Suspendida
                        </span>
                      ) : c.planEfectivo === "PREMIUM" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                          <Crown className="w-3 h-3" />
                          Premium{getCicloTag(c.planCiclo) ? ` · ${getCicloTag(c.planCiclo)}` : ""}
                        </span>
                      ) : c.estaVencido ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                          <AlertTriangle className="w-3 h-3" />
                          Vencido → Modo Free
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                          Plan Free
                        </span>
                      )}

                      {esPorVencer && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                          Vence en {c.diasRestantes}d
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      {c.adminEmail && (
                        <span className="font-medium text-slate-700">
                          {c.adminNombre ? `${c.adminNombre} (${c.adminEmail})` : c.adminEmail}
                        </span>
                      )}
                      <span>Alta: {fmtFecha(c.createdAtIso)}</span>
                      {c.nit && <span>NIT: {c.nit}</span>}
                      <button
                        type="button"
                        onClick={() => copiarId(c.id)}
                        className="inline-flex items-center gap-1 font-mono text-[11px] bg-slate-100 hover:bg-slate-200/80 text-slate-600 px-1.5 py-0.5 rounded cursor-pointer"
                        title="Copiar ID de comercio"
                      >
                        {copiedId === c.id ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{c.id}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {c.cambiosPlan.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setHistorialOpenId((prev) => (prev === c.id ? null : c.id))
                      }
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5 text-slate-500" />
                      <span>Historial ({c.cambiosPlan.length})</span>
                      {isHistOpen ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                  <GestionarPlanModal comercio={c} />
                </div>
              </div>

              {/* MÉTRICAS DE USO + VIGENCIA */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-100">
                <div className="bg-slate-50 rounded-xl px-2.5 py-2">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Órd. mes
                  </span>
                  <span className="text-sm font-black text-slate-900">{c.uso.ordenesMes}</span>
                </div>
                <div className="bg-slate-50 rounded-xl px-2.5 py-2">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Órd. total
                  </span>
                  <span className="text-sm font-black text-slate-900">{c.uso.ordenesTotal}</span>
                </div>
                <div className="bg-slate-50 rounded-xl px-2.5 py-2">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Referencias
                  </span>
                  <span className="text-sm font-black text-slate-900">{c.uso.referencias}</span>
                </div>
                <div className="bg-slate-50 rounded-xl px-2.5 py-2">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Talleres
                  </span>
                  <span className="text-sm font-black text-slate-900">{c.uso.talleres}</span>
                </div>
                <div className="bg-slate-50 rounded-xl px-2.5 py-2">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Clientes
                  </span>
                  <span className="text-sm font-black text-slate-900">{c.uso.clientes}</span>
                </div>
                <div className="bg-slate-50 rounded-xl px-2.5 py-2">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Usuarios
                  </span>
                  <span className="text-sm font-black text-slate-900">{c.uso.usuarios}</span>
                </div>
              </div>

              {(c.venceEnIso || c.notaBackoffice) && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
                  <div>
                    {c.venceEnIso && (
                      <span>
                        Vencimiento:{" "}
                        <strong
                          className={
                            c.estaVencido
                              ? "text-rose-700"
                              : esPorVencer
                              ? "text-amber-700"
                              : "text-slate-800"
                          }
                        >
                          {fmtFecha(c.venceEnIso)}
                        </strong>
                      </span>
                    )}
                  </div>
                  {c.notaBackoffice && (
                    <span className="bg-indigo-50/70 text-indigo-800 px-2.5 py-1 rounded-lg font-medium">
                      Nota: {c.notaBackoffice}
                    </span>
                  )}
                </div>
              )}

              {/* HISTORIAL DESPLEGABLE */}
              {isHistOpen && c.cambiosPlan.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Últimos movimientos del plan
                  </p>
                  <div className="space-y-1.5">
                    {c.cambiosPlan.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs bg-slate-50 px-3 py-2 rounded-xl border border-slate-100"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-800">
                            {log.planAnterior} → {log.planNuevo}
                            {log.planCiclo ? ` (${getCicloTag(log.planCiclo)})` : ""}
                          </span>
                          {log.estadoNuevo === "SUSPENDIDA" && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold text-[10px]">
                              SUSPENDIDA
                            </span>
                          )}
                          {log.nota && (
                            <span className="text-slate-600">· {log.nota}</span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {fmtFechaHora(log.createdAtIso)} · {log.actorEmail}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}

        {comerciosFiltrados.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-sm text-slate-500">
            No encontramos comercios con esos filtros.
          </div>
        )}
      </div>
    </div>
  );
}
