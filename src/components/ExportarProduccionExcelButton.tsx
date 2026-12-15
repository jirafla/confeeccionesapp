"use client";

import { useState } from "react";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { descargarWorkbookExcel, ExcelRow } from "@/lib/excel";

type ProduccionApiResponse = {
  empresaNombre: string;
  mes: number;
  anio: number;
  mostrarPrecios: boolean;
  resumen: {
    ordenesEntregadas: number;
    prendasBuenasMes: number;
    mermasMes: number;
    ordenesEnCorte: number;
    lotesActivosTalleres: number;
    prendasActivasTalleres: number;
    inversionTotalMes?: number;
    ingresoTotalMes?: number;
    utilidadTotalMes?: number;
  };
  entregadas: {
    orden: string;
    referencia: string;
    prenda: string;
    cliente: string;
    talleres: string;
    fechaCreacion: string;
    fechaEntregado: string;
    cantidadPedida: number;
    prendasBuenas: number;
    reprocesos: number;
    mermas: number;
    despachadasCliente: number;
    costoCorteTotal?: number;
    costoConfeccionTotal?: number;
    costoMaterialesTotal?: number;
    costoUnitarioTotal?: number;
    costoProduccionTotal?: number;
    precioVentaUnitario?: number;
    margenPorcentaje?: number | null;
    utilidadTotal?: number | null;
  }[];
  lotesActivos: {
    orden: string;
    prenda: string;
    taller: string;
    cliente: string;
    cantidadAsignada: number;
    colores: string;
    fechaEnvio: string;
    fechaEntregaEsperada: string;
    esReproceso: string;
    precioUnitario?: number;
    totalNeto?: number;
    totalAbonado?: number;
    saldoPendiente?: number;
  }[];
  error?: string;
};

export default function ExportarProduccionExcelButton({
  mesSeleccionado,
  anioSeleccionado,
  nombrePeriodo,
}: {
  mesSeleccionado: number;
  anioSeleccionado: number;
  nombrePeriodo: string;
}) {
  const [exportando, setExportando] = useState(false);

  const handleExport = async () => {
    try {
      setExportando(true);
      const res = await fetch(
        `/api/exportar/produccion?mes=${mesSeleccionado}&anio=${anioSeleccionado}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as ProduccionApiResponse;
      if (!res.ok || data.error) {
        toast.error(data.error || "No se pudo exportar el reporte.");
        return;
      }

      const resumenRows: ExcelRow[] = [
        { Indicador: "Empresa", Valor: data.empresaNombre },
        { Indicador: "Período consultado", Valor: nombrePeriodo },
        { Indicador: "Órdenes entregadas en el mes", Valor: data.resumen.ordenesEntregadas },
        { Indicador: "Prendas buenas entregadas", Valor: data.resumen.prendasBuenasMes },
        { Indicador: "Mermas del mes", Valor: data.resumen.mermasMes },
        { Indicador: "Órdenes activas en Corte", Valor: data.resumen.ordenesEnCorte },
        { Indicador: "Lotes activos en Talleres", Valor: data.resumen.lotesActivosTalleres },
        { Indicador: "Prendas activas en Talleres", Valor: data.resumen.prendasActivasTalleres },
        ...(data.mostrarPrecios
          ? [
              {
                Indicador: "Inversión total producción (entregadas mes)",
                Valor: data.resumen.inversionTotalMes ?? 0,
              },
              {
                Indicador: "Ingreso estimado (órdenes con precio venta)",
                Valor: data.resumen.ingresoTotalMes ?? 0,
              },
              {
                Indicador: "Utilidad estimada (órdenes con precio venta)",
                Valor: data.resumen.utilidadTotalMes ?? 0,
              },
            ]
          : []),
      ];

      const entregadasRows: ExcelRow[] = data.entregadas.map((e) => ({
        Orden: e.orden,
        Referencia: e.referencia,
        Prenda: e.prenda,
        Cliente: e.cliente,
        Talleres: e.talleres,
        "Fecha Creación": e.fechaCreacion,
        "Fecha Entrega": e.fechaEntregado,
        "Pedidas (uds)": e.cantidadPedida,
        "Buenas (uds)": e.prendasBuenas,
        Reprocesos: e.reprocesos,
        Mermas: e.mermas,
        "Despachadas Cliente": e.despachadasCliente,
        ...(data.mostrarPrecios
          ? {
              "Costo Corte": e.costoCorteTotal ?? 0,
              "Costo Confección": e.costoConfeccionTotal ?? 0,
              "Costo Materiales": e.costoMaterialesTotal ?? 0,
              "Costo Unitario": e.costoUnitarioTotal ?? 0,
              "Costo Total Producción": e.costoProduccionTotal ?? 0,
              "Precio Venta / Ud": e.precioVentaUnitario ?? 0,
              "Margen (%)": e.margenPorcentaje ?? "",
              "Utilidad Total": e.utilidadTotal ?? "",
            }
          : {}),
      }));

      const lotesRows: ExcelRow[] = data.lotesActivos.map((l) => ({
        Orden: l.orden,
        Prenda: l.prenda,
        Taller: l.taller,
        Cliente: l.cliente,
        "Cantidad (uds)": l.cantidadAsignada,
        "Colores / Detalle": l.colores || "Global",
        "Fecha Envío": l.fechaEnvio,
        "Entrega Pactada": l.fechaEntregaEsperada,
        Reproceso: l.esReproceso,
        ...(data.mostrarPrecios
          ? {
              "Precio Unitario": l.precioUnitario ?? 0,
              "Total Neto": l.totalNeto ?? 0,
              Abonado: l.totalAbonado ?? 0,
              "Saldo Pendiente": l.saldoPendiente ?? 0,
            }
          : {}),
      }));

      const slugPeriodo = nombrePeriodo.replace(/\s+/g, "_");
      await descargarWorkbookExcel(`Produccion_${slugPeriodo}.xlsx`, [
        { name: "Resumen", rows: resumenRows },
        {
          name: "Entregadas",
          rows: entregadasRows,
          emptyColumns: ["Orden", "Referencia", "Prenda", "Cliente", "Buenas (uds)"],
        },
        {
          name: "Lotes en Talleres",
          rows: lotesRows,
          emptyColumns: ["Orden", "Taller", "Cliente", "Cantidad (uds)", "Entrega Pactada"],
        },
      ]);

      toast.success(`Excel de ${nombrePeriodo} descargado.`);
    } catch (error) {
      console.error("Error exportando Excel:", error);
      toast.error("No se pudo generar el archivo Excel.");
    } finally {
      setExportando(false);
    }
  };

  return (
    <button
      type="button"
      disabled={exportando}
      onClick={handleExport}
      title={`Exportar producción de ${nombrePeriodo} a Excel`}
      aria-label="Exportar Excel"
      className="flex items-center justify-center gap-2 bg-white border border-emerald-200 text-emerald-700 p-2.5 sm:px-4 sm:py-2.5 rounded-xl text-sm font-semibold hover:bg-emerald-50 transition-colors disabled:opacity-50 cursor-pointer"
    >
      {exportando ? (
        <Loader2 className="w-5 h-5 sm:w-4 sm:h-4 animate-spin" />
      ) : (
        <FileSpreadsheet className="w-5 h-5 sm:w-4 sm:h-4" />
      )}
      <span className="hidden sm:inline">
        {exportando ? "Exportando..." : "Exportar Excel"}
      </span>
    </button>
  );
}
