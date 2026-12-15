import { parseCostosMateriales } from "@/lib/ordenes";

export function fmtDinero(val: number): string {
  const rounded = Math.round(val);
  if (rounded < 0) {
    return `-$${Math.abs(rounded).toLocaleString("es-CO")}`;
  }
  return `$${rounded.toLocaleString("es-CO")}`;
}

export const CATEGORIAS_GASTO = [
  {
    id: "ARRIENDO",
    label: "Arriendo",
    color: "#6366f1",
    badgeCls: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80",
  },
  {
    id: "NOMINA",
    label: "Nómina / Personal",
    color: "#3b82f6",
    badgeCls: "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80",
  },
  {
    id: "MATERIALES",
    label: "Telas / Insumos",
    color: "#8b5cf6",
    badgeCls: "bg-violet-50 text-violet-700 ring-1 ring-violet-200/80",
  },
  {
    id: "TRANSPORTE",
    label: "Transporte / Mensajería",
    color: "#f59e0b",
    badgeCls: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80",
  },
  {
    id: "SERVICIOS",
    label: "Servicios Públicos",
    color: "#06b6d4",
    badgeCls: "bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200/80",
  },
  {
    id: "OTROS",
    label: "Otros Gastos",
    color: "#64748b",
    badgeCls: "bg-slate-100 text-slate-700 ring-1 ring-slate-200/80",
  },
] as const;

export type CategoriaGastoId = (typeof CATEGORIAS_GASTO)[number]["id"];

export function getCategoriaGastoInfo(categoria: string) {
  return (
    CATEGORIAS_GASTO.find((c) => c.id === categoria) ||
    CATEGORIAS_GASTO[CATEGORIAS_GASTO.length - 1]
  );
}

export const METODOS_PAGO = [
  { id: "TRANSFERENCIA", label: "Transferencia" },
  { id: "EFECTIVO", label: "Efectivo" },
  { id: "NEQUI", label: "Nequi" },
  { id: "DAVIPLATA", label: "Daviplata" },
  { id: "OTRO", label: "Otro" },
] as const;

export type MetodoPagoId = (typeof METODOS_PAGO)[number]["id"];

export function getMetodoPagoLabel(metodo?: string | null): string {
  if (!metodo) return "";
  const found = METODOS_PAGO.find((m) => m.id === metodo);
  return found ? found.label : metodo;
}

export type EstadoCobroOrden =
  | "SIN_PRECIO"
  | "ANTICIPO"
  | "PENDIENTE"
  | "ABONADO"
  | "COBRADO";

export function calcularCobroOrden(params: {
  estado: string;
  cantidadTotal: number;
  cantidadBuenas: number;
  precioVentaUnitario?: number | null;
  costosMateriales?: string | null;
  cobros: { monto: number }[];
}) {
  const precioDesdeCostos = parseCostosMateriales(params.costosMateriales).precioVenta || 0;
  const precioUnitario =
    params.precioVentaUnitario && params.precioVentaUnitario > 0
      ? params.precioVentaUnitario
      : precioDesdeCostos;

  const unidadesFacturables =
    params.estado === "ENTREGADO" && params.cantidadBuenas > 0
      ? params.cantidadBuenas
      : params.cantidadTotal;

  const valorVentaTotal = precioUnitario * unidadesFacturables;
  const totalCobrado = params.cobros.reduce((s, c) => s + c.monto, 0);
  const saldoPorCobrar =
    valorVentaTotal > 0 ? Math.max(0, valorVentaTotal - totalCobrado) : 0;

  let estadoCobro: EstadoCobroOrden;
  if (valorVentaTotal <= 0) {
    estadoCobro = totalCobrado > 0 ? "ANTICIPO" : "SIN_PRECIO";
  } else if (saldoPorCobrar <= 0.01) {
    estadoCobro = "COBRADO";
  } else if (totalCobrado > 0) {
    estadoCobro = "ABONADO";
  } else {
    estadoCobro = "PENDIENTE";
  }

  return {
    precioUnitario,
    unidadesFacturables,
    valorVentaTotal,
    totalCobrado,
    saldoPorCobrar,
    estadoCobro,
  };
}
