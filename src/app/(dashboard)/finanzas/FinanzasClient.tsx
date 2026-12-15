"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Check,
  Factory,
  LayoutDashboard,
  Package,
  Receipt,
  ReceiptText,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import CobrosClienteModal, { CobroClienteItem } from "@/components/CobrosClienteModal";
import PagosLoteModal, { AbonoItem } from "@/components/PagosLoteModal";
import ExportarPagosTalleresExcelButton from "@/components/ExportarPagosTalleresExcelButton";
import { eliminarGastoOperativo } from "@/app/actions/finanzasActions";
import {
  CATEGORIAS_GASTO,
  EstadoCobroOrden,
  fmtDinero,
  getCategoriaGastoInfo,
} from "@/lib/finanzas";
import { estadoOrden } from "@/lib/ordenes";
import FinanzasCharts from "./FinanzasCharts";
import NuevoGastoModal from "./NuevoGastoModal";

export type OrdenFinanzasItem = {
  id: string;
  nombre: string;
  prendaNombre: string | null;
  referenciaCodigo: string;
  clienteId: string;
  clienteNombre: string;
  estadoOrden: string;
  cantidadTotal: number;
  cantidadBuenas: number;
  unidadesFacturables: number;
  precioUnitario: number;
  valorVentaTotal: number;
  totalCobrado: number;
  saldoPorCobrar: number;
  estadoCobro: EstadoCobroOrden;
  enPeriodoSeleccionado: boolean;
  cobros: CobroClienteItem[];
};

export type LoteCuentaPagarItem = {
  id: string;
  ordenId: string;
  ordenNombre: string;
  prendaNombre: string | null;
  clienteNombre: string;
  tallerId: string;
  tallerNombre: string;
  fechaEnvioIso: string;
  estadoLote: string;
  esReproceso: boolean;
  unidadesPagables: number;
  totalNeto: number;
  totalAbonado: number;
  saldoPendiente: number;
  estadoPago: string;
  abonos: AbonoItem[];
};

export type GastoOperativoItem = {
  id: string;
  concepto: string;
  categoria: string;
  monto: number;
  fechaIso: string;
  nota: string | null;
};

export type ResumenFinanzasData = {
  ingresosCobradosMes: number;
  pagosTalleresMes: number;
  gastosOperativosMes: number;
  balanceCajaMes: number;
  margenCajaPct: number | null;
  totalPorCobrarClientes: number;
  ordenesConSaldoCount: number;
  totalPorPagarTalleres: number;
  lotesConSaldoCount: number;
  talleresConSaldoCount: number;
  ventasEntregadasMes: number;
  costoProduccionEntregadasMes: number;
  utilidadBrutaMes: number;
  margenBrutoPct: number | null;
  ordenesEntregadasMesCount: number;
  ordenesEntregadasSinPrecioCount: number;
};

type TabId = "RESUMEN" | "COBROS" | "PAGOS" | "GASTOS";
type FiltroCobrosEstado = "TODOS" | "POR_COBRAR" | "COBRADOS" | "SIN_PRECIO";
type FiltroPagosEstado = "CON_SALDO" | "TODOS" | "PAGADOS";

const fmtFecha = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export default function FinanzasClient({
  initialTab,
  nombrePeriodo,
  permiteEliminar,
  resumen,
  flujo6Meses,
  distribucionEgresosMes,
  ordenesFinanzas,
  lotesPorPagar,
  gastosMes,
}: {
  initialTab: TabId;
  nombrePeriodo: string;
  permiteEliminar: boolean;
  resumen: ResumenFinanzasData;
  flujo6Meses: { name: string; ingresos: number; egresos: number }[];
  distribucionEgresosMes: { name: string; value: number; fill: string }[];
  ordenesFinanzas: OrdenFinanzasItem[];
  lotesPorPagar: LoteCuentaPagarItem[];
  gastosMes: GastoOperativoItem[];
}) {
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);

  // Filtros Tab 2 (Ventas y Cobros)
  const [qCobros, setQCobros] = useState("");
  const [estadoCobrosFilter, setEstadoCobrosFilter] =
    useState<FiltroCobrosEstado>("TODOS");
  const [alcanceCobros, setAlcanceCobros] = useState<"TODAS" | "MES">("TODAS");
  const [clienteFilter, setClienteFilter] = useState<string>("TODOS");

  // Filtros Tab 3 (Cuentas por Pagar)
  const [qPagos, setQPagos] = useState("");
  const [estadoPagosFilter, setEstadoPagosFilter] =
    useState<FiltroPagosEstado>("CON_SALDO");
  const [tallerFilter, setTallerFilter] = useState<string>("TODOS");

  // Filtros Tab 4 (Gastos Operativos)
  const [qGastos, setQGastos] = useState("");
  const [categoriaFilter, setCategoriaFilter] = useState<string>("TODAS");
  const [confirmDeleteGastoId, setConfirmDeleteGastoId] = useState<string | null>(
    null
  );
  const [deletingGastoId, setDeletingGastoId] = useState<string | null>(null);

  const cambiarTab = (next: TabId) => {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "RESUMEN") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", next.toLowerCase());
      }
      window.history.replaceState(null, "", url.pathname + url.search);
    }
  };

  // Listas auxiliares para filtros
  const clientesDisponibles = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const o of ordenesFinanzas) {
      mapa.set(o.clienteId, o.clienteNombre);
    }
    return Array.from(mapa.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [ordenesFinanzas]);

  const talleresConSaldoResumen = useMemo(() => {
    const mapa = new Map<
      string,
      { id: string; nombre: string; lotes: number; saldo: number }
    >();
    for (const l of lotesPorPagar) {
      if (l.saldoPendiente <= 0.01) continue;
      const curr = mapa.get(l.tallerId) || {
        id: l.tallerId,
        nombre: l.tallerNombre,
        lotes: 0,
        saldo: 0,
      };
      curr.lotes += 1;
      curr.saldo += l.saldoPendiente;
      mapa.set(l.tallerId, curr);
    }
    return Array.from(mapa.values()).sort((a, b) => b.saldo - a.saldo);
  }, [lotesPorPagar]);

  const talleresDisponibles = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const l of lotesPorPagar) {
      mapa.set(l.tallerId, l.tallerNombre);
    }
    return Array.from(mapa.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [lotesPorPagar]);

  // Filtrado Tab 2: Ventas y Cobros
  const ordenesCobrosFiltradas = useMemo(() => {
    const q = qCobros.trim().toLowerCase();
    return ordenesFinanzas.filter((o) => {
      if (alcanceCobros === "MES" && !o.enPeriodoSeleccionado) return false;
      if (clienteFilter !== "TODOS" && o.clienteId !== clienteFilter) return false;

      if (estadoCobrosFilter === "POR_COBRAR") {
        if (o.saldoPorCobrar <= 0.01) return false;
      } else if (estadoCobrosFilter === "COBRADOS") {
        if (o.estadoCobro !== "COBRADO") return false;
      } else if (estadoCobrosFilter === "SIN_PRECIO") {
        if (o.estadoCobro !== "SIN_PRECIO" && o.estadoCobro !== "ANTICIPO") {
          return false;
        }
      }

      if (q) {
        const match =
          o.nombre.toLowerCase().includes(q) ||
          o.clienteNombre.toLowerCase().includes(q) ||
          o.referenciaCodigo.toLowerCase().includes(q) ||
          (o.prendaNombre && o.prendaNombre.toLowerCase().includes(q));
        if (!match) return false;
      }

      return true;
    });
  }, [ordenesFinanzas, alcanceCobros, clienteFilter, estadoCobrosFilter, qCobros]);

  const totalesCobrosFiltrados = useMemo(() => {
    return ordenesCobrosFiltradas.reduce(
      (acc, o) => {
        acc.venta += o.valorVentaTotal;
        acc.cobrado += o.totalCobrado;
        acc.saldo += o.saldoPorCobrar;
        return acc;
      },
      { venta: 0, cobrado: 0, saldo: 0 }
    );
  }, [ordenesCobrosFiltradas]);

  // Filtrado Tab 3: Cuentas por Pagar
  const lotesPagosFiltrados = useMemo(() => {
    const q = qPagos.trim().toLowerCase();
    return lotesPorPagar.filter((l) => {
      if (tallerFilter !== "TODOS" && l.tallerId !== tallerFilter) return false;

      if (estadoPagosFilter === "CON_SALDO" && l.saldoPendiente <= 0.01) {
        return false;
      }
      if (estadoPagosFilter === "PAGADOS" && l.saldoPendiente > 0.01) {
        return false;
      }

      if (q) {
        const match =
          l.tallerNombre.toLowerCase().includes(q) ||
          l.ordenNombre.toLowerCase().includes(q) ||
          l.clienteNombre.toLowerCase().includes(q) ||
          (l.prendaNombre && l.prendaNombre.toLowerCase().includes(q));
        if (!match) return false;
      }

      return true;
    });
  }, [lotesPorPagar, tallerFilter, estadoPagosFilter, qPagos]);

  const totalesPagosFiltrados = useMemo(() => {
    return lotesPagosFiltrados.reduce(
      (acc, l) => {
        acc.neto += l.totalNeto;
        acc.abonado += l.totalAbonado;
        acc.saldo += l.saldoPendiente;
        return acc;
      },
      { neto: 0, abonado: 0, saldo: 0 }
    );
  }, [lotesPagosFiltrados]);

  // Filtrado Tab 4: Gastos Operativos
  const gastosSubtotalesCategoria = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of gastosMes) {
      map.set(g.categoria, (map.get(g.categoria) || 0) + g.monto);
    }
    return map;
  }, [gastosMes]);

  const gastosFiltrados = useMemo(() => {
    const q = qGastos.trim().toLowerCase();
    return gastosMes.filter((g) => {
      if (categoriaFilter !== "TODAS" && g.categoria !== categoriaFilter) {
        return false;
      }
      if (q) {
        const match =
          g.concepto.toLowerCase().includes(q) ||
          (g.nota && g.nota.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [gastosMes, categoriaFilter, qGastos]);

  const totalGastosFiltrados = useMemo(
    () => gastosFiltrados.reduce((s, g) => s + g.monto, 0),
    [gastosFiltrados]
  );

  const handleEliminarGasto = async (gastoId: string) => {
    setDeletingGastoId(gastoId);
    const res = await eliminarGastoOperativo(gastoId);
    setDeletingGastoId(null);
    setConfirmDeleteGastoId(null);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Gasto eliminado.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Selector de 4 pestañas */}
      <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 bg-slate-200/70 p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => cambiarTab("RESUMEN")}
          className={`inline-flex items-center justify-center sm:justify-start gap-2 min-h-[40px] px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap min-w-0 ${
            activeTab === "RESUMEN"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <LayoutDashboard
            className={`w-4 h-4 shrink-0 ${
              activeTab === "RESUMEN" ? "text-blue-600" : "text-slate-400"
            }`}
          />
          <span className="truncate">Resumen</span>
        </button>

        <button
          type="button"
          onClick={() => cambiarTab("COBROS")}
          className={`inline-flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 min-h-[40px] px-2.5 sm:px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap min-w-0 ${
            activeTab === "COBROS"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Receipt
            className={`w-4 h-4 shrink-0 ${
              activeTab === "COBROS" ? "text-emerald-600" : "text-slate-400"
            }`}
          />
          <span className="truncate">Ventas y Cobros</span>
          {resumen.ordenesConSaldoCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold shrink-0 ${
                activeTab === "COBROS"
                  ? "bg-amber-50 text-amber-800"
                  : "bg-slate-300/70 text-slate-700"
              }`}
            >
              {resumen.ordenesConSaldoCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => cambiarTab("PAGOS")}
          className={`inline-flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 min-h-[40px] px-2.5 sm:px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap min-w-0 ${
            activeTab === "PAGOS"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Factory
            className={`w-4 h-4 shrink-0 ${
              activeTab === "PAGOS" ? "text-blue-600" : "text-slate-400"
            }`}
          />
          <span className="truncate">Por Pagar</span>
          {resumen.lotesConSaldoCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold shrink-0 ${
                activeTab === "PAGOS"
                  ? "bg-rose-50 text-rose-700"
                  : "bg-slate-300/70 text-slate-700"
              }`}
            >
              {resumen.lotesConSaldoCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => cambiarTab("GASTOS")}
          className={`inline-flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 min-h-[40px] px-2.5 sm:px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap min-w-0 ${
            activeTab === "GASTOS"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <ReceiptText
            className={`w-4 h-4 shrink-0 ${
              activeTab === "GASTOS" ? "text-indigo-600" : "text-slate-400"
            }`}
          />
          <span className="sm:hidden">Gastos</span>
          <span className="hidden sm:inline">Gastos Operativos</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold shrink-0 ${
              activeTab === "GASTOS"
                ? "bg-indigo-50 text-indigo-700"
                : "bg-slate-300/70 text-slate-700"
            }`}
          >
            {gastosMes.length}
          </span>
        </button>
      </div>

      {/* TAB 1: RESUMEN FINANCIERO */}
      {activeTab === "RESUMEN" && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* KPIs principales (6 tarjetas) */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {/* 1. Ingresos cobrados del mes */}
            <button
              type="button"
              onClick={() => {
                setAlcanceCobros("MES");
                setEstadoCobrosFilter("TODOS");
                cambiarTab("COBROS");
              }}
              className="group text-left bg-white p-4 sm:p-5 rounded-2xl border border-emerald-200/80 shadow-sm bg-gradient-to-br from-white to-emerald-50/30 hover:border-emerald-400 hover:shadow-md transition-all flex flex-col justify-between cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-bold text-emerald-700 uppercase tracking-wider">
                  Ingresos Cobrados
                </span>
                <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <p className="text-lg sm:text-2xl font-black text-emerald-700 tabular-nums break-words">
                  {fmtDinero(resumen.ingresosCobradosMes)}
                </p>
                <p className="text-[11px] sm:text-xs text-emerald-700/80 font-medium mt-1 leading-snug">
                  Entregadas: {fmtDinero(resumen.ventasEntregadasMes)}
                </p>
              </div>
            </button>

            {/* 2. Pagos a talleres del mes */}
            <button
              type="button"
              onClick={() => {
                setEstadoPagosFilter("TODOS");
                cambiarTab("PAGOS");
              }}
              className="group text-left bg-white p-4 sm:p-5 rounded-2xl border border-blue-200/80 shadow-sm bg-gradient-to-br from-white to-blue-50/30 hover:border-blue-400 hover:shadow-md transition-all flex flex-col justify-between cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-bold text-blue-700 uppercase tracking-wider">
                  Pagos a Talleres
                </span>
                <div className="w-8 h-8 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                  <Factory className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <p className="text-lg sm:text-2xl font-black text-blue-700 tabular-nums break-words">
                  {fmtDinero(resumen.pagosTalleresMes)}
                </p>
                <p className="text-[11px] sm:text-xs text-blue-700/80 font-medium mt-1 leading-snug">
                  Abonos en {nombrePeriodo.toLowerCase()}
                </p>
              </div>
            </button>

            {/* 3. Gastos operativos del mes */}
            <button
              type="button"
              onClick={() => cambiarTab("GASTOS")}
              className="group text-left bg-white p-4 sm:p-5 rounded-2xl border border-indigo-200/80 shadow-sm bg-gradient-to-br from-white to-indigo-50/30 hover:border-indigo-400 hover:shadow-md transition-all flex flex-col justify-between cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-bold text-indigo-700 uppercase tracking-wider">
                  Gastos Operativos
                </span>
                <div className="w-8 h-8 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                  <ReceiptText className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <p className="text-lg sm:text-2xl font-black text-indigo-700 tabular-nums break-words">
                  {fmtDinero(resumen.gastosOperativosMes)}
                </p>
                <p className="text-[11px] sm:text-xs text-indigo-700/80 font-medium mt-1 leading-snug">
                  {gastosMes.length}{" "}
                  {gastosMes.length === 1 ? "gasto" : "gastos"}
                </p>
              </div>
            </button>

            {/* 4. Balance de caja del mes */}
            <div
              className={`bg-white p-4 sm:p-5 rounded-2xl border shadow-sm flex flex-col justify-between ${
                resumen.balanceCajaMes >= 0
                  ? "border-slate-200/80"
                  : "border-rose-200 bg-gradient-to-br from-white to-rose-50/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider ${
                    resumen.balanceCajaMes >= 0 ? "text-slate-500" : "text-rose-700"
                  }`}
                >
                  Balance de Caja
                </span>
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    resumen.balanceCajaMes >= 0
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-rose-100 text-rose-600"
                  }`}
                >
                  {resumen.balanceCajaMes >= 0 ? (
                    <Wallet className="w-4 h-4" />
                  ) : (
                    <TrendingDown className="w-4 h-4" />
                  )}
                </div>
              </div>
              <div className="mt-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <p
                    className={`text-lg sm:text-2xl font-black tabular-nums break-words ${
                      resumen.balanceCajaMes >= 0
                        ? "text-slate-900"
                        : "text-rose-600"
                    }`}
                  >
                    {fmtDinero(resumen.balanceCajaMes)}
                  </p>
                  {resumen.margenCajaPct !== null && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        resumen.margenCajaPct >= 0
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {resumen.margenCajaPct}%
                    </span>
                  )}
                </div>
                <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-1 leading-snug">
                  Ingresos − Talleres − Gastos
                </p>
              </div>
            </div>

            {/* 5. Cartera por cobrar clientes */}
            <button
              type="button"
              onClick={() => {
                setAlcanceCobros("TODAS");
                setEstadoCobrosFilter("POR_COBRAR");
                cambiarTab("COBROS");
              }}
              className="group text-left bg-white p-4 sm:p-5 rounded-2xl border border-amber-200/90 shadow-sm bg-gradient-to-br from-white to-amber-50/35 hover:border-amber-400 hover:shadow-md transition-all flex flex-col justify-between cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-bold text-amber-800 uppercase tracking-wider">
                  Por Cobrar (Clientes)
                </span>
                <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-lg sm:text-2xl font-black text-amber-800 tabular-nums break-words">
                    {fmtDinero(resumen.totalPorCobrarClientes)}
                  </p>
                  <p className="text-[11px] sm:text-xs text-amber-800/80 font-medium mt-1 leading-snug">
                    {resumen.ordenesConSaldoCount}{" "}
                    {resumen.ordenesConSaldoCount === 1
                      ? "orden con saldo"
                      : "órdenes con saldo"}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-amber-500 group-hover:translate-x-1 transition-transform shrink-0" />
              </div>
            </button>

            {/* 6. Cartera por pagar talleres */}
            <button
              type="button"
              onClick={() => {
                setEstadoPagosFilter("CON_SALDO");
                setTallerFilter("TODOS");
                cambiarTab("PAGOS");
              }}
              className="group text-left bg-white p-4 sm:p-5 rounded-2xl border border-rose-200/80 shadow-sm bg-gradient-to-br from-white to-rose-50/35 hover:border-rose-400 hover:shadow-md transition-all flex flex-col justify-between cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-bold text-rose-700 uppercase tracking-wider">
                  Por Pagar (Talleres)
                </span>
                <div className="w-8 h-8 rounded-xl bg-rose-100 flex items-center justify-center text-rose-600 shrink-0">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-lg sm:text-2xl font-black text-rose-700 tabular-nums break-words">
                    {fmtDinero(resumen.totalPorPagarTalleres)}
                  </p>
                  <p className="text-[11px] sm:text-xs text-rose-700/80 font-medium mt-1 leading-snug">
                    {resumen.lotesConSaldoCount} lotes · {resumen.talleresConSaldoCount}{" "}
                    {resumen.talleresConSaldoCount === 1 ? "taller" : "talleres"}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-rose-400 group-hover:translate-x-1 transition-transform shrink-0" />
              </div>
            </button>
          </div>

          {/* Gráficos */}
          <FinanzasCharts
            flujo6Meses={flujo6Meses}
            distribucionEgresosMes={distribucionEgresosMes}
            nombrePeriodo={nombrePeriodo}
          />

          {/* Tarjeta Rentabilidad Producción del Mes */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Rentabilidad de Producción ({nombrePeriodo})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Basado en {resumen.ordenesEntregadasMesCount}{" "}
                  {resumen.ordenesEntregadasMesCount === 1
                    ? "orden entregada"
                    : "órdenes entregadas"}{" "}
                  al cliente en el período (corte + confección + materiales registrados).
                </p>
              </div>
              {resumen.margenBrutoPct !== null && (
                <span
                  className={`self-start sm:self-auto px-3 py-1 rounded-full text-xs font-black ${
                    resumen.utilidadBrutaMes >= 0
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                  }`}
                >
                  Margen Bruto {resumen.margenBrutoPct}%
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-4">
                <p className="text-[11px] font-bold uppercase text-slate-400">
                  Ventas Entregadas
                </p>
                <p className="text-xl font-black text-slate-900 mt-1">
                  {fmtDinero(resumen.ventasEntregadasMes)}
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-4">
                <p className="text-[11px] font-bold uppercase text-slate-400">
                  Costo Producción
                </p>
                <p className="text-xl font-black text-slate-900 mt-1">
                  {fmtDinero(resumen.costoProduccionEntregadasMes)}
                </p>
              </div>
              <div
                className={`border rounded-xl p-4 ${
                  resumen.utilidadBrutaMes >= 0
                    ? "bg-emerald-50/70 border-emerald-200/80"
                    : "bg-rose-50/70 border-rose-200/80"
                }`}
              >
                <p
                  className={`text-[11px] font-bold uppercase ${
                    resumen.utilidadBrutaMes >= 0
                      ? "text-emerald-700"
                      : "text-rose-700"
                  }`}
                >
                  Utilidad Bruta Estimada
                </p>
                <p
                  className={`text-xl font-black mt-1 ${
                    resumen.utilidadBrutaMes >= 0
                      ? "text-emerald-800"
                      : "text-rose-700"
                  }`}
                >
                  {fmtDinero(resumen.utilidadBrutaMes)}
                </p>
              </div>
            </div>

            {resumen.ordenesEntregadasSinPrecioCount > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50/80 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Hay{" "}
                    <strong>{resumen.ordenesEntregadasSinPrecioCount}</strong>{" "}
                    {resumen.ordenesEntregadasSinPrecioCount === 1
                      ? "orden entregada en este mes sin precio de venta"
                      : "órdenes entregadas en este mes sin precio de venta"}
                    .
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAlcanceCobros("MES");
                    setEstadoCobrosFilter("SIN_PRECIO");
                    cambiarTab("COBROS");
                  }}
                  className="text-xs font-bold text-amber-900 hover:underline self-end sm:self-auto shrink-0 cursor-pointer"
                >
                  Completar precios →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: VENTAS Y COBROS (CUENTAS POR COBRAR CLIENTES) */}
      {activeTab === "COBROS" && (
        <div className="space-y-4 animate-in fade-in duration-300">
          {/* Cinta resumen */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
            <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 sm:p-4">
              <p className="text-[10px] sm:text-xs font-bold uppercase text-slate-400">
                Total Venta (Filtro)
              </p>
              <p className="text-lg sm:text-xl font-black text-slate-900 mt-1 tabular-nums">
                {fmtDinero(totalesCobrosFiltrados.venta)}
              </p>
            </div>
            <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-3.5 sm:p-4">
              <p className="text-[10px] sm:text-xs font-bold uppercase text-emerald-700">
                Cobrado
              </p>
              <p className="text-lg sm:text-xl font-black text-emerald-700 mt-1 tabular-nums">
                {fmtDinero(totalesCobrosFiltrados.cobrado)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 bg-amber-50/80 border border-amber-200 rounded-2xl p-3.5 sm:p-4">
              <p className="text-[10px] sm:text-xs font-bold uppercase text-amber-800">
                Por Cobrar
              </p>
              <p className="text-lg sm:text-xl font-black text-amber-800 mt-1 tabular-nums">
                {fmtDinero(totalesCobrosFiltrados.saldo)}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            {/* Barra de filtros */}
            <div className="p-4 sm:px-6 border-b border-slate-100 bg-slate-50/50 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Estado cobro pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "TODOS", label: "Todos" },
                      { id: "POR_COBRAR", label: "Por cobrar" },
                      { id: "COBRADOS", label: "Cobrados" },
                      { id: "SIN_PRECIO", label: "Sin precio" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setEstadoCobrosFilter(f.id)}
                      className={`min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        estadoCobrosFilter === f.id
                          ? "bg-slate-900 text-white"
                          : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}

                  <div className="h-5 w-px bg-slate-200 mx-1 hidden sm:block" />

                  <div className="inline-flex bg-slate-200/70 p-0.5 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setAlcanceCobros("TODAS")}
                      className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        alcanceCobros === "TODAS"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600"
                      }`}
                    >
                      Todas
                    </button>
                    <button
                      type="button"
                      onClick={() => setAlcanceCobros("MES")}
                      className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        alcanceCobros === "MES"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600"
                      }`}
                    >
                      {nombrePeriodo}
                    </button>
                  </div>
                </div>

                {/* Buscador + Cliente */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <select
                    value={clienteFilter}
                    onChange={(e) => setClienteFilter(e.target.value)}
                    aria-label="Filtrar por cliente"
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="TODOS">Todos los clientes</option>
                    {clientesDisponibles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={qCobros}
                      onChange={(e) => setQCobros(e.target.value)}
                      placeholder="Buscar orden, prenda, cliente..."
                      className="w-full sm:w-56 min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>
              </div>
            </div>

            {ordenesCobrosFiltradas.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No se encontraron órdenes con los filtros seleccionados.
              </div>
            ) : (
              <>
                {/* Móvil: tarjetas */}
                <ul className="sm:hidden divide-y divide-slate-100">
                  {ordenesCobrosFiltradas.map((o) => {
                    const estOrd = estadoOrden(o.estadoOrden);
                    return (
                      <li key={o.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <Link
                                href={`/ordenes/${o.id}`}
                                className="font-black text-slate-900 hover:text-blue-600 truncate"
                              >
                                {o.nombre}
                              </Link>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${estOrd.badge}`}
                              >
                                {estOrd.label}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 truncate mt-0.5">
                              {o.clienteNombre} · {o.unidadesFacturables} uds
                              {o.precioUnitario > 0
                                ? ` · ${fmtDinero(o.precioUnitario)}/ud`
                                : ""}
                            </p>
                          </div>
                          <CobrosClienteModal
                            ordenId={o.id}
                            ordenNombre={o.nombre}
                            clienteNombre={o.clienteNombre}
                            unidadesFacturables={o.unidadesFacturables}
                            precioUnitario={o.precioUnitario}
                            valorVentaTotal={o.valorVentaTotal}
                            totalCobrado={o.totalCobrado}
                            saldoPorCobrar={o.saldoPorCobrar}
                            estadoCobro={o.estadoCobro}
                            cobros={o.cobros}
                            permiteEliminar={permiteEliminar}
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 rounded-xl p-2.5">
                          <div>
                            <span className="text-slate-400 block text-[10px] font-bold uppercase">
                              Venta
                            </span>
                            <span className="font-bold text-slate-800">
                              {o.valorVentaTotal > 0
                                ? fmtDinero(o.valorVentaTotal)
                                : "—"}
                            </span>
                          </div>
                          <div>
                            <span className="text-emerald-600 block text-[10px] font-bold uppercase">
                              Cobrado
                            </span>
                            <span className="font-bold text-emerald-700">
                              {fmtDinero(o.totalCobrado)}
                            </span>
                          </div>
                          <div>
                            <span className="text-amber-700 block text-[10px] font-bold uppercase">
                              Saldo
                            </span>
                            <span className="font-bold text-amber-800">
                              {o.valorVentaTotal > 0
                                ? fmtDinero(o.saldoPorCobrar)
                                : "—"}
                            </span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Escritorio: tabla */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-700">
                    <thead className="bg-slate-50 text-[11px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100">
                      <tr>
                        <th className="py-3 px-4 sm:px-6">Orden</th>
                        <th className="py-3 px-4">Cliente</th>
                        <th className="py-3 px-4">Estado</th>
                        <th className="py-3 px-4 text-right">Uds</th>
                        <th className="py-3 px-4 text-right">Precio / Ud</th>
                        <th className="py-3 px-4 text-right">Total Venta</th>
                        <th className="py-3 px-4 text-right">Cobrado</th>
                        <th className="py-3 px-4 text-right">Saldo</th>
                        <th className="py-3 px-4 sm:px-6 text-right">Cobros</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ordenesCobrosFiltradas.map((o) => {
                        const estOrd = estadoOrden(o.estadoOrden);
                        return (
                          <tr
                            key={o.id}
                            className="hover:bg-slate-50/70 transition-colors"
                          >
                            <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                              <Link
                                href={`/ordenes/${o.id}`}
                                className="font-black text-slate-900 hover:text-blue-600 transition-colors"
                              >
                                {o.nombre}
                              </Link>
                              {o.prendaNombre && (
                                <span className="block text-xs text-slate-400 truncate max-w-[170px]">
                                  {o.prendaNombre}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-slate-800 whitespace-nowrap">
                              {o.clienteNombre}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${estOrd.badge}`}
                              >
                                {estOrd.label}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-semibold whitespace-nowrap">
                              {o.unidadesFacturables}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap text-slate-600">
                              {o.precioUnitario > 0
                                ? fmtDinero(o.precioUnitario)
                                : "—"}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                              {o.valorVentaTotal > 0
                                ? fmtDinero(o.valorVentaTotal)
                                : "—"}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-emerald-700 whitespace-nowrap">
                              {fmtDinero(o.totalCobrado)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-amber-800 whitespace-nowrap">
                              {o.valorVentaTotal > 0
                                ? fmtDinero(o.saldoPorCobrar)
                                : "—"}
                            </td>
                            <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                              <CobrosClienteModal
                                ordenId={o.id}
                                ordenNombre={o.nombre}
                                clienteNombre={o.clienteNombre}
                                unidadesFacturables={o.unidadesFacturables}
                                precioUnitario={o.precioUnitario}
                                valorVentaTotal={o.valorVentaTotal}
                                totalCobrado={o.totalCobrado}
                                saldoPorCobrar={o.saldoPorCobrar}
                                estadoCobro={o.estadoCobro}
                                cobros={o.cobros}
                                permiteEliminar={permiteEliminar}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CUENTAS POR PAGAR (TALLERES CONSOLIDADO) */}
      {activeTab === "PAGOS" && (
        <div className="space-y-4 animate-in fade-in duration-300">
          {/* Cinta resumen + Exportar Excel */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
            <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 sm:p-4">
              <p className="text-[10px] sm:text-xs font-bold uppercase text-slate-400">
                Total Neto (Filtro)
              </p>
              <p className="text-lg sm:text-xl font-black text-slate-900 mt-1 tabular-nums">
                {fmtDinero(totalesPagosFiltrados.neto)}
              </p>
            </div>
            <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-3.5 sm:p-4">
              <p className="text-[10px] sm:text-xs font-bold uppercase text-emerald-700">
                Abonado
              </p>
              <p className="text-lg sm:text-xl font-black text-emerald-700 mt-1 tabular-nums">
                {fmtDinero(totalesPagosFiltrados.abonado)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 bg-rose-50/80 border border-rose-200 rounded-2xl p-3.5 sm:p-4">
              <p className="text-[10px] sm:text-xs font-bold uppercase text-rose-700">
                Saldo por Pagar
              </p>
              <p className="text-lg sm:text-xl font-black text-rose-700 mt-1 tabular-nums">
                {fmtDinero(totalesPagosFiltrados.saldo)}
              </p>
            </div>
          </div>

          {/* Chips rápidos por taller con saldo pendiente */}
          {talleresConSaldoResumen.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Saldos Pendientes por Taller
                </p>
                {tallerFilter !== "TODOS" && (
                  <Link
                    href={`/talleres/${tallerFilter}`}
                    className="text-xs font-bold text-blue-600 hover:underline inline-flex items-center gap-1 min-h-[36px]"
                  >
                    Ir al taller / Liquidación PDF →
                  </Link>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTallerFilter("TODOS")}
                  className={`min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    tallerFilter === "TODOS"
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Todos ({talleresConSaldoResumen.length})
                </button>
                {talleresConSaldoResumen.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      setTallerFilter(tallerFilter === t.id ? "TODOS" : t.id)
                    }
                    className={`min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      tallerFilter === t.id
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-rose-50/70 text-rose-800 border-rose-200 hover:bg-rose-100"
                    }`}
                  >
                    <span>{t.nombre}</span>
                    <span className="opacity-80">· {fmtDinero(t.saldo)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            {/* Barra filtros */}
            <div className="p-4 sm:px-6 border-b border-slate-100 bg-slate-50/50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "CON_SALDO", label: "Con saldo pendiente" },
                    { id: "TODOS", label: "Todos" },
                    { id: "PAGADOS", label: "Pagados" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setEstadoPagosFilter(f.id)}
                    className={`min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      estadoPagosFilter === f.id
                        ? "bg-slate-900 text-white"
                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
                <select
                  value={tallerFilter}
                  onChange={(e) => setTallerFilter(e.target.value)}
                  aria-label="Filtrar por taller"
                  className="w-full sm:w-auto min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="TODOS">Todos los talleres</option>
                  {talleresDisponibles.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nombre}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:flex-initial">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={qPagos}
                      onChange={(e) => setQPagos(e.target.value)}
                      placeholder="Buscar taller u orden..."
                      className="w-full sm:w-48 min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <ExportarPagosTalleresExcelButton
                    tallerId={tallerFilter !== "TODOS" ? tallerFilter : undefined}
                    tallerNombre={
                      tallerFilter !== "TODOS"
                        ? talleresDisponibles.find((t) => t.id === tallerFilter)
                            ?.nombre
                        : undefined
                    }
                    compact
                  />
                </div>
              </div>
            </div>

            {lotesPagosFiltrados.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No hay lotes que coincidan con este filtro de cuentas por pagar.
              </div>
            ) : (
              <>
                {/* Móvil: tarjetas */}
                <ul className="sm:hidden divide-y divide-slate-100">
                  {lotesPagosFiltrados.map((l) => {
                    const fechaEnvioCorta = new Date(
                      l.fechaEnvioIso
                    ).toLocaleDateString("es-CO", {
                      day: "2-digit",
                      month: "short",
                    });
                    return (
                    <li key={l.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Link
                              href={`/talleres/${l.tallerId}`}
                              className="font-bold text-slate-900 hover:text-blue-600 truncate"
                            >
                              {l.tallerNombre}
                            </Link>
                            <span className="text-slate-300">·</span>
                            <Link
                              href={`/ordenes/${l.ordenId}`}
                              className="font-black text-blue-600 hover:underline"
                            >
                              {l.ordenNombre}
                            </Link>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                            {l.clienteNombre} · {l.unidadesPagables} uds · Envío{" "}
                            {fechaEnvioCorta}
                          </p>
                        </div>

                        <PagosLoteModal
                          asignacionId={l.id}
                          titulo={`${l.ordenNombre} · ${l.tallerNombre}`}
                          subtitulo={l.prendaNombre || l.clienteNombre}
                          totalNeto={l.totalNeto}
                          totalAbonado={l.totalAbonado}
                          saldoPendiente={l.saldoPendiente}
                          estadoPago={l.estadoPago}
                          abonos={l.abonos}
                          permiteEliminar={permiteEliminar}
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 rounded-xl p-2.5">
                        <div>
                          <span className="text-slate-400 block text-[10px] font-bold uppercase">
                            Total Neto
                          </span>
                          <span className="font-bold text-slate-800">
                            {fmtDinero(l.totalNeto)}
                          </span>
                        </div>
                        <div>
                          <span className="text-emerald-600 block text-[10px] font-bold uppercase">
                            Abonado
                          </span>
                          <span className="font-bold text-emerald-700">
                            {fmtDinero(l.totalAbonado)}
                          </span>
                        </div>
                        <div>
                          <span className="text-rose-600 block text-[10px] font-bold uppercase">
                            Saldo
                          </span>
                          <span className="font-bold text-rose-700">
                            {fmtDinero(l.saldoPendiente)}
                          </span>
                        </div>
                      </div>
                    </li>
                    );
                  })}
                </ul>

                {/* Escritorio: tabla */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-700">
                    <thead className="bg-slate-50 text-[11px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100">
                      <tr>
                        <th className="py-3 px-4 sm:px-6">Taller</th>
                        <th className="py-3 px-4">Orden</th>
                        <th className="py-3 px-4">Envío</th>
                        <th className="py-3 px-4">Lote</th>
                        <th className="py-3 px-4 text-right">Uds</th>
                        <th className="py-3 px-4 text-right">Total Neto</th>
                        <th className="py-3 px-4 text-right">Abonado</th>
                        <th className="py-3 px-4 text-right">Saldo</th>
                        <th className="py-3 px-4 sm:px-6 text-right">Pagos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {lotesPagosFiltrados.map((l) => (
                        <tr
                          key={l.id}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-3.5 px-4 sm:px-6 font-bold text-slate-900 whitespace-nowrap">
                            <Link
                              href={`/talleres/${l.tallerId}`}
                              className="hover:text-blue-600 inline-flex items-center gap-1.5"
                            >
                              <Factory className="w-3.5 h-3.5 text-slate-400" />
                              {l.tallerNombre}
                            </Link>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <Link
                              href={`/ordenes/${l.ordenId}`}
                              className="font-black text-slate-900 hover:text-blue-600"
                            >
                              {l.ordenNombre}
                            </Link>
                            <span className="block text-xs text-slate-400 truncate max-w-[150px]">
                              {l.clienteNombre}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                            {fmtFecha(l.fechaEnvioIso)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                l.estadoLote === "ENTREGADO"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-blue-50 text-blue-700"
                              }`}
                            >
                              {l.estadoLote === "ENTREGADO"
                                ? "Recibido"
                                : "En taller"}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold whitespace-nowrap">
                            {l.unidadesPagables}
                          </td>
                          <td className="py-3.5 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                            {fmtDinero(l.totalNeto)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-bold text-emerald-700 whitespace-nowrap">
                            {fmtDinero(l.totalAbonado)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-bold text-rose-700 whitespace-nowrap">
                            {fmtDinero(l.saldoPendiente)}
                          </td>
                          <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                            <PagosLoteModal
                              asignacionId={l.id}
                              titulo={`${l.ordenNombre} · ${l.tallerNombre}`}
                              subtitulo={l.prendaNombre || l.clienteNombre}
                              totalNeto={l.totalNeto}
                              totalAbonado={l.totalAbonado}
                              saldoPendiente={l.saldoPendiente}
                              estadoPago={l.estadoPago}
                              abonos={l.abonos}
                              permiteEliminar={permiteEliminar}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: GASTOS OPERATIVOS */}
      {activeTab === "GASTOS" && (
        <div className="space-y-4 animate-in fade-in duration-300">
          {/* Cabecera total del mes + botón registrar gasto */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase text-slate-400">
                Gastos Operativos · {nombrePeriodo}
              </p>
              <div className="flex items-baseline gap-2.5 mt-0.5 flex-wrap">
                <p className="text-2xl font-black text-slate-900">
                  {fmtDinero(totalGastosFiltrados)}
                </p>
                <span className="text-xs text-slate-500 font-medium">
                  ({gastosFiltrados.length}{" "}
                  {gastosFiltrados.length === 1 ? "movimiento" : "movimientos"}
                  {categoriaFilter !== "TODAS" || qGastos ? " en filtro" : ""})
                </span>
              </div>
            </div>
            <NuevoGastoModal />
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            {/* Filtro por categorías + buscador */}
            <div className="p-4 sm:px-6 border-b border-slate-100 bg-slate-50/50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoriaFilter("TODAS")}
                  className={`min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    categoriaFilter === "TODAS"
                      ? "bg-slate-900 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Todas · {fmtDinero(resumen.gastosOperativosMes)}
                </button>
                {CATEGORIAS_GASTO.map((cat) => {
                  const sub = gastosSubtotalesCategoria.get(cat.id) || 0;
                  const active = categoriaFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        setCategoriaFilter(active ? "TODAS" : cat.id)
                      }
                      className={`min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? "bg-blue-600 text-white"
                          : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {cat.label}
                      {sub > 0 ? ` · ${fmtDinero(sub)}` : ""}
                    </button>
                  );
                })}
              </div>

              <div className="relative shrink-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={qGastos}
                  onChange={(e) => setQGastos(e.target.value)}
                  placeholder="Buscar concepto o nota..."
                  className="w-full sm:w-56 min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {gastosFiltrados.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="font-bold text-slate-800 text-sm">
                  No hay gastos operativos registrados en {nombrePeriodo}
                </p>
                <p className="text-xs text-slate-500">
                  Registra arriendo, nómina, compras de telas o servicios para
                  calcular tu flujo neto real del mes.
                </p>
              </div>
            ) : (
              <>
                {/* Móvil: tarjetas */}
                <ul className="sm:hidden divide-y divide-slate-100">
                  {gastosFiltrados.map((g) => {
                    const cat = getCategoriaGastoInfo(g.categoria);
                    const confirmando = confirmDeleteGastoId === g.id;
                    return (
                      <li
                        key={g.id}
                        className="p-4 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cat.badgeCls}`}
                            >
                              {cat.label}
                            </span>
                            <span className="text-xs text-slate-400">
                              {fmtFecha(g.fechaIso)}
                            </span>
                          </div>
                          <p className="font-bold text-slate-900 text-sm mt-1 truncate">
                            {g.concepto}
                          </p>
                          {g.nota && (
                            <p className="text-xs text-slate-500 truncate">
                              {g.nota}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <p className="font-black text-slate-900 text-sm tabular-nums">
                            {fmtDinero(g.monto)}
                          </p>
                          {permiteEliminar &&
                            (confirmando ? (
                              <button
                                type="button"
                                disabled={deletingGastoId === g.id}
                                onClick={() => handleEliminarGasto(g.id)}
                                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Borrar
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteGastoId(g.id)}
                                title="Eliminar gasto"
                                className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ))}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Escritorio: tabla */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-700">
                    <thead className="bg-slate-50 text-[11px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100">
                      <tr>
                        <th className="py-3 px-4 sm:px-6">Fecha</th>
                        <th className="py-3 px-4">Concepto</th>
                        <th className="py-3 px-4">Categoría</th>
                        <th className="py-3 px-4">Nota / Comprobante</th>
                        <th className="py-3 px-4 text-right">Monto</th>
                        {permiteEliminar && (
                          <th className="py-3 px-4 sm:px-6 text-right">
                            Acción
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {gastosFiltrados.map((g) => {
                        const cat = getCategoriaGastoInfo(g.categoria);
                        const confirmando = confirmDeleteGastoId === g.id;
                        return (
                          <tr
                            key={g.id}
                            className="hover:bg-slate-50/70 transition-colors"
                          >
                            <td className="py-3.5 px-4 sm:px-6 text-xs text-slate-500 whitespace-nowrap">
                              {fmtFecha(g.fechaIso)}
                            </td>
                            <td className="py-3.5 px-4 font-bold text-slate-900">
                              {g.concepto}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${cat.badgeCls}`}
                              >
                                {cat.label}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-500 max-w-xs truncate">
                              {g.nota || "—"}
                            </td>
                            <td className="py-3.5 px-4 text-right font-black text-slate-900 whitespace-nowrap">
                              {fmtDinero(g.monto)}
                            </td>
                            {permiteEliminar && (
                              <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                                {confirmando ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmDeleteGastoId(null)
                                      }
                                      className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingGastoId === g.id}
                                      onClick={() => handleEliminarGasto(g.id)}
                                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                    >
                                      Confirmar
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteGastoId(g.id)
                                    }
                                    title="Eliminar gasto"
                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
