"use client";

import { useState } from "react";
import { FileSpreadsheet, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import ModalPortal from "@/components/ModalPortal";
import { descargarWorkbookExcel, ExcelRow } from "@/lib/excel";

const MESES = [
  { num: 1, label: "Enero" },
  { num: 2, label: "Febrero" },
  { num: 3, label: "Marzo" },
  { num: 4, label: "Abril" },
  { num: 5, label: "Mayo" },
  { num: 6, label: "Junio" },
  { num: 7, label: "Julio" },
  { num: 8, label: "Agosto" },
  { num: 9, label: "Septiembre" },
  { num: 10, label: "Octubre" },
  { num: 11, label: "Noviembre" },
  { num: 12, label: "Diciembre" },
];

type PagosApiResponse = {
  empresaNombre: string;
  resumenTalleres: {
    taller: string;
    telefono: string;
    lotes: number;
    unidadesPagables: number;
    mermas: number;
    totalNeto: number;
    totalAbonado: number;
    saldoPendiente: number;
  }[];
  detalleLotes: {
    taller: string;
    orden: string;
    prenda: string;
    cliente: string;
    fechaEnvio: string;
    fechaEntregaEsperada: string;
    estadoLote: string;
    cantidadAsignada: number;
    mermas: number;
    unidadesPagables: number;
    precioUnitario: number;
    descuentoReproceso: number;
    totalNeto: number;
    totalAbonado: number;
    saldoPendiente: number;
    estadoPago: string;
  }[];
  historialAbonos: {
    fecha: string;
    taller: string;
    orden: string;
    monto: number;
    nota: string;
  }[];
  error?: string;
};

export default function ExportarPagosTalleresExcelButton({
  tallerId,
  tallerNombre,
  compact = false,
}: {
  tallerId?: string;
  tallerNombre?: string;
  compact?: boolean;
}) {
  const ahora = new Date();
  const anioActual = ahora.getFullYear();

  const [isOpen, setIsOpen] = useState(false);
  const [soloPendientes, setSoloPendientes] = useState(true);
  const [filtrarPorMes, setFiltrarPorMes] = useState(false);
  const [mes, setMes] = useState(ahora.getMonth() + 1);
  const [anio, setAnio] = useState(anioActual);
  const [exportando, setExportando] = useState(false);

  const aniosDisponibles: number[] = [];
  for (let y = anioActual + 1; y >= Math.min(2024, anioActual - 2); y--) {
    aniosDisponibles.push(y);
  }

  const handleDescargar = async () => {
    try {
      setExportando(true);
      const params = new URLSearchParams();
      if (tallerId) params.set("tallerId", tallerId);
      params.set("soloPendientes", soloPendientes ? "1" : "0");
      if (filtrarPorMes) {
        params.set("mes", String(mes));
        params.set("anio", String(anio));
      }

      const res = await fetch(`/api/exportar/pagos-talleres?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as PagosApiResponse;
      if (!res.ok || data.error) {
        toast.error(data.error || "No se pudo exportar el Excel de pagos.");
        return;
      }

      if (data.detalleLotes.length === 0) {
        toast.error("No hay lotes que coincidan con ese filtro.");
        return;
      }

      const resumenRows: ExcelRow[] = data.resumenTalleres.map((r) => ({
        Taller: r.taller,
        Teléfono: r.telefono || "Sin teléfono",
        Lotes: r.lotes,
        "Unidades Pagables": r.unidadesPagables,
        Mermas: r.mermas,
        "Total Neto": r.totalNeto,
        "Total Abonado": r.totalAbonado,
        "Saldo Pendiente": r.saldoPendiente,
      }));

      const detalleRows: ExcelRow[] = data.detalleLotes.map((d) => ({
        Taller: d.taller,
        Orden: d.orden,
        Prenda: d.prenda,
        Cliente: d.cliente,
        "Fecha Envío": d.fechaEnvio,
        "Entrega Pactada": d.fechaEntregaEsperada,
        "Estado Lote": d.estadoLote,
        "Asignadas (uds)": d.cantidadAsignada,
        Mermas: d.mermas,
        "Pagables (uds)": d.unidadesPagables,
        "Precio Unitario": d.precioUnitario,
        Descuento: d.descuentoReproceso,
        "Total Neto": d.totalNeto,
        Abonado: d.totalAbonado,
        Saldo: d.saldoPendiente,
        "Estado Pago": d.estadoPago,
      }));

      const abonosRows: ExcelRow[] = data.historialAbonos.map((ab) => ({
        Fecha: ab.fecha,
        Taller: ab.taller,
        Orden: ab.orden,
        Monto: ab.monto,
        Nota: ab.nota,
      }));

      const baseName = tallerNombre
        ? `Pagos_${tallerNombre.replace(/[^a-zA-Z0-9_-]+/g, "_")}`
        : "Liquidacion_Pagos_Talleres";
      const suffix = filtrarPorMes ? `_${MESES[mes - 1].label}_${anio}` : "";

      await descargarWorkbookExcel(`${baseName}${suffix}.xlsx`, [
        {
          name: "Resumen Talleres",
          rows: resumenRows,
          emptyColumns: ["Taller", "Lotes", "Total Neto", "Total Abonado", "Saldo Pendiente"],
        },
        {
          name: "Detalle Lotes",
          rows: detalleRows,
          emptyColumns: ["Taller", "Orden", "Total Neto", "Abonado", "Saldo"],
        },
        {
          name: "Historial Abonos",
          rows: abonosRows,
          emptyColumns: ["Fecha", "Taller", "Orden", "Monto", "Nota"],
        },
      ]);

      toast.success("Reporte de pagos descargado en Excel.");
      setIsOpen(false);
    } catch (error) {
      console.error("Error exportando pagos a Excel:", error);
      toast.error("No se pudo generar el archivo Excel.");
    } finally {
      setExportando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        title="Exportar liquidación de pagos a Excel (.xlsx)"
        aria-label="Exportar pagos Excel"
        className={
          compact
            ? "inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 sm:px-3.5 rounded-xl text-xs sm:text-sm font-semibold bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 transition-colors shadow-xs cursor-pointer shrink-0"
            : "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 transition-colors shadow-sm cursor-pointer"
        }
      >
        <FileSpreadsheet className="w-4 h-4 shrink-0" />
        {compact ? (
          <>
            <span className="sm:hidden">Excel</span>
            <span className="hidden sm:inline">Excel Pagos</span>
          </>
        ) : (
          <span>Excel Pagos</span>
        )}
      </button>

      {isOpen && (
        <ModalPortal onClose={() => !exportando && setIsOpen(false)}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => !exportando && setIsOpen(false)}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-md p-6 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                    Exportar Pagos a Excel
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {tallerNombre || "Todos los talleres de la empresa"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={exportando}
                  onClick={() => setIsOpen(false)}
                  className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={soloPendientes}
                    onChange={(e) => setSoloPendientes(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-emerald-600"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Solo lotes con saldo pendiente
                    </p>
                    <p className="text-xs text-slate-500">
                      Desmarca para incluir también lotes ya saldados al 100%.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={filtrarPorMes}
                    onChange={(e) => setFiltrarPorMes(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-emerald-600"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Filtrar por mes de envío
                    </p>
                    <p className="text-xs text-slate-500">
                      Exporta únicamente los lotes despachados en un mes específico.
                    </p>
                  </div>
                </label>

                {filtrarPorMes && (
                  <div className="grid grid-cols-2 gap-2.5 pl-1">
                    <select
                      value={mes}
                      onChange={(e) => setMes(parseInt(e.target.value))}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-blue-500"
                    >
                      {MESES.map((m) => (
                        <option key={m.num} value={m.num}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={anio}
                      onChange={(e) => setAnio(parseInt(e.target.value))}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-blue-500"
                    >
                      {aniosDisponibles.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={exportando}
                  onClick={() => setIsOpen(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={exportando}
                  onClick={handleDescargar}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {exportando ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileSpreadsheet className="w-4 h-4" />
                  )}
                  {exportando ? "Exportando..." : "Descargar .xlsx"}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
