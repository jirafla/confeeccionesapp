"use client";

import { useState } from "react";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { descargarWorkbookExcel, ExcelRow } from "@/lib/excel";

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

type FinanzasApiResponse = {
  empresaNombre: string;
  mes: number;
  anio: number;
  resumenFinanciero: {
    ingresosCobradosMes: number;
    ventasEntregadasMes: number;
    costoProduccionEntregadasMes: number;
    utilidadBrutaMes: number;
    pagosTalleresMes: number;
    gastosOperativosMes: number;
    balanceCajaMes: number;
    totalPorCobrarClientes: number;
    totalPorPagarTalleres: number;
  };
  ventasCobros: {
    orden: string;
    prenda: string;
    cliente: string;
    estado: string;
    unidadesFacturables: number;
    precioUnitario: number;
    valorVentaTotal: number;
    totalCobrado: number;
    saldoPorCobrar: number;
    estadoCobro: string;
  }[];
  historialCobrosMes: {
    fecha: string;
    orden: string;
    cliente: string;
    metodo: string;
    monto: number;
    nota: string;
  }[];
  pagosTalleres: {
    taller: string;
    orden: string;
    cliente: string;
    fechaEnvio: string;
    estadoLote: string;
    unidadesPagables: number;
    totalNeto: number;
    totalAbonado: number;
    saldoPendiente: number;
  }[];
  gastosOperativosMes: {
    fecha: string;
    concepto: string;
    categoria: string;
    monto: number;
    nota: string;
  }[];
  error?: string;
};

export default function ExportarFinanzasExcelButton({
  mesSeleccionado,
  anioSeleccionado,
  nombrePeriodo,
}: {
  mesSeleccionado: number;
  anioSeleccionado: number;
  nombrePeriodo: string;
}) {
  const [exportando, setExportando] = useState(false);

  const handleExportar = async () => {
    try {
      setExportando(true);
      const res = await fetch(
        `/api/exportar/finanzas?mes=${mesSeleccionado}&anio=${anioSeleccionado}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as FinanzasApiResponse;
      if (!res.ok || data.error) {
        toast.error(data.error || "No se pudo exportar el Excel financiero.");
        return;
      }

      const r = data.resumenFinanciero;
      const resumenRows: ExcelRow[] = [
        { Concepto: "Empresa", Valor: data.empresaNombre },
        { Concepto: "Período", Valor: nombrePeriodo },
        { Concepto: "Ingresos Cobrados en el Mes", Valor: r.ingresosCobradosMes },
        { Concepto: "Pagos a Talleres en el Mes", Valor: r.pagosTalleresMes },
        { Concepto: "Gastos Operativos en el Mes", Valor: r.gastosOperativosMes },
        { Concepto: "Balance de Caja del Mes", Valor: r.balanceCajaMes },
        {
          Concepto: "Ventas Facturables (Entregadas en el Mes)",
          Valor: r.ventasEntregadasMes,
        },
        {
          Concepto: "Costo Producción (Entregadas en el Mes)",
          Valor: r.costoProduccionEntregadasMes,
        },
        {
          Concepto: "Utilidad Bruta Estimada del Mes",
          Valor: r.utilidadBrutaMes,
        },
        {
          Concepto: "Cartera Total por Cobrar (Clientes)",
          Valor: r.totalPorCobrarClientes,
        },
        {
          Concepto: "Cartera Total por Pagar (Talleres)",
          Valor: r.totalPorPagarTalleres,
        },
      ];

      const ventasRows: ExcelRow[] = data.ventasCobros.map((v) => ({
        Orden: v.orden,
        Prenda: v.prenda,
        Cliente: v.cliente,
        Estado: v.estado,
        Unidades: v.unidadesFacturables,
        "Precio / Ud": v.precioUnitario,
        "Total Venta": v.valorVentaTotal,
        Cobrado: v.totalCobrado,
        "Saldo por Cobrar": v.saldoPorCobrar,
        "Estado Cobro": v.estadoCobro,
      }));

      const cobrosMesRows: ExcelRow[] = data.historialCobrosMes.map((c) => ({
        Fecha: c.fecha,
        Orden: c.orden,
        Cliente: c.cliente,
        Método: c.metodo,
        Monto: c.monto,
        Nota: c.nota,
      }));

      const talleresRows: ExcelRow[] = data.pagosTalleres.map((p) => ({
        Taller: p.taller,
        Orden: p.orden,
        Cliente: p.cliente,
        "Fecha Envío": p.fechaEnvio,
        "Estado Lote": p.estadoLote,
        "Uds Pagables": p.unidadesPagables,
        "Total Neto": p.totalNeto,
        Abonado: p.totalAbonado,
        "Saldo Pendiente": p.saldoPendiente,
      }));

      const gastosRows: ExcelRow[] = data.gastosOperativosMes.map((g) => ({
        Fecha: g.fecha,
        Concepto: g.concepto,
        Categoría: g.categoria,
        Monto: g.monto,
        Nota: g.nota,
      }));

      const nombreMes = MESES[mesSeleccionado - 1] || String(mesSeleccionado);
      await descargarWorkbookExcel(
        `Finanzas_${nombreMes}_${anioSeleccionado}.xlsx`,
        [
          { name: "Resumen Financiero", rows: resumenRows },
          {
            name: "Ventas y Cobros",
            rows: ventasRows,
            emptyColumns: [
              "Orden",
              "Cliente",
              "Total Venta",
              "Cobrado",
              "Saldo por Cobrar",
            ],
          },
          {
            name: "Cobros del Mes",
            rows: cobrosMesRows,
            emptyColumns: ["Fecha", "Orden", "Cliente", "Método", "Monto"],
          },
          {
            name: "Pagos a Talleres",
            rows: talleresRows,
            emptyColumns: ["Taller", "Orden", "Total Neto", "Abonado", "Saldo Pendiente"],
          },
          {
            name: "Gastos Operativos",
            rows: gastosRows,
            emptyColumns: ["Fecha", "Concepto", "Categoría", "Monto", "Nota"],
          },
        ]
      );

      toast.success(`Reporte financiero de ${nombrePeriodo} descargado.`);
    } catch (err) {
      console.error("Error exportando Excel financiero:", err);
      toast.error("No se pudo generar el archivo Excel financiero.");
    } finally {
      setExportando(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleExportar}
      disabled={exportando}
      title={`Exportar finanzas de ${nombrePeriodo} a Excel (.xlsx)`}
      aria-label="Exportar Excel financiero"
      className="inline-flex items-center justify-center gap-2 bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 p-2.5 sm:px-3.5 sm:py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-xs disabled:opacity-50 cursor-pointer shrink-0"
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
