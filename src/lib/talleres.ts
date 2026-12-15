import { SignalLow, SignalMedium, SignalHigh } from "lucide-react";

export const CAPACIDAD_OPCIONES = [
  {
    id: "BAJA",
    label: "Baja",
    desc: "Lotes pequeños",
    icon: SignalLow,
    activeCls: "border-sky-500 bg-sky-50/80 text-sky-900 ring-2 ring-sky-200",
    badgeCls: "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80",
  },
  {
    id: "MEDIA",
    label: "Media",
    desc: "Volumen medio",
    icon: SignalMedium,
    activeCls: "border-blue-600 bg-blue-50/80 text-blue-900 ring-2 ring-blue-200",
    badgeCls: "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80",
  },
  {
    id: "ALTA",
    label: "Alta",
    desc: "Gran volumen",
    icon: SignalHigh,
    activeCls: "border-indigo-600 bg-indigo-50/80 text-indigo-900 ring-2 ring-indigo-200",
    badgeCls: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80",
  },
] as const;

export function getCapacidadInfo(capacidad?: string | null) {
  if (!capacidad) return null;
  return CAPACIDAD_OPCIONES.find((c) => c.id === capacidad) || null;
}

export function getEstadoFechaLote(
  fechaEntregaEsperada: Date | string | null | undefined,
  estadoLote: string
) {
  if (!fechaEntregaEsperada) {
    return {
      label: "Sin fecha pactada",
      shortDate: "Sin fecha",
      badgeClass: "bg-slate-100 text-slate-500 border-slate-200/80",
      dotClass: "bg-slate-400",
      urgent: false,
    };
  }

  const fecha = new Date(fechaEntregaEsperada);
  if (isNaN(fecha.getTime())) {
    return {
      label: "Sin fecha pactada",
      shortDate: "Sin fecha",
      badgeClass: "bg-slate-100 text-slate-500 border-slate-200/80",
      dotClass: "bg-slate-400",
      urgent: false,
    };
  }

  const shortDate = fecha.toLocaleDateString("es-CO", { day: "2-digit", month: "short" });

  if (estadoLote === "ENTREGADO") {
    return {
      label: `Pactada: ${shortDate}`,
      shortDate,
      badgeClass: "bg-slate-100 text-slate-500 border-slate-200/80",
      dotClass: "bg-slate-400",
      urgent: false,
    };
  }

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const meta = new Date(fecha);
  meta.setHours(0, 0, 0, 0);

  const diffDays = Math.round((meta.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const dias = Math.abs(diffDays);
    return {
      label: dias === 1 ? "Vencido hace 1 día" : `Vencido hace ${dias} días`,
      shortDate,
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
      dotClass: "bg-rose-500",
      urgent: true,
    };
  }

  if (diffDays === 0) {
    return {
      label: "Vence hoy",
      shortDate,
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      dotClass: "bg-amber-500",
      urgent: true,
    };
  }

  if (diffDays <= 2) {
    return {
      label: diffDays === 1 ? "Vence mañana" : "Vence en 2 días",
      shortDate,
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200/80",
      dotClass: "bg-amber-500",
      urgent: true,
    };
  }

  return {
    label: `En tiempo (${shortDate})`,
    shortDate,
    badgeClass: "bg-emerald-50/80 text-emerald-700 border-emerald-200/80",
    dotClass: "bg-emerald-500",
    urgent: false,
  };
}

export function getContactoLinks(
  telefono?: string | null,
  mensaje?: string | null
) {
  if (!telefono) return null;
  const digits = telefono.replace(/\D/g, "");
  if (digits.length < 7) return null;
  const waNumber =
    digits.length === 10 && digits.startsWith("3") ? `57${digits}` : digits;
  const textParam = mensaje?.trim()
    ? `?text=${encodeURIComponent(mensaje.trim())}`
    : "";
  return {
    telHref: `tel:${digits}`,
    whatsappHref: `https://wa.me/${waNumber}${textParam}`,
  };
}

export function construirMensajeWhatsAppLote(params: {
  tipo: "ENVIO" | "RECORDATORIO";
  tallerNombre: string;
  empresaNombre?: string;
  ordenNombre: string;
  prendaNombre?: string | null;
  cantidad: number;
  coloresAsignados?: string | null;
  fechaEntrega?: Date | string | null;
  insumosEntregados?: string | null;
}) {
  const fechaObj = params.fechaEntrega ? new Date(params.fechaEntrega) : null;
  const fechaValida = fechaObj && !isNaN(fechaObj.getTime()) ? fechaObj : null;
  const fechaStr = fechaValida
    ? fechaValida.toLocaleDateString("es-CO", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "";
  const refDesc = params.prendaNombre
    ? `${params.ordenNombre} (${params.prendaNombre})`
    : params.ordenNombre;
  const coloresPart = params.coloresAsignados?.trim()
    ? ` (${params.coloresAsignados.trim()})`
    : "";
  const firma = params.empresaNombre?.trim()
    ? ` — ${params.empresaNombre.trim()}`
    : "";

  if (params.tipo === "ENVIO") {
    const partes = [
      `Hola ${params.tallerNombre}, te enviamos el lote de la orden *${refDesc}*: *${params.cantidad} prendas*${coloresPart}.`,
    ];
    if (params.insumosEntregados?.trim()) {
      partes.push(`Insumos entregados: ${params.insumosEntregados.trim()}.`);
    }
    if (fechaStr) {
      partes.push(`Fecha de entrega pactada: *${fechaStr}*.`);
    }
    partes.push(`Gracias${firma}`);
    return partes.join(" ");
  }

  let momento = "pendiente (sin fecha pactada aún)";
  if (fechaValida) {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const meta = new Date(fechaValida);
    meta.setHours(0, 0, 0, 0);
    const diffDays = Math.round((meta.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));

    momento = `programada para el *${fechaStr}*`;
    if (diffDays < 0) {
      const d = Math.abs(diffDays);
      momento = `que venció hace ${d} ${d === 1 ? "día" : "días"} (${fechaStr})`;
    } else if (diffDays === 0) {
      momento = `programada para *hoy (${fechaStr})*`;
    } else if (diffDays === 1) {
      momento = `programada para *mañana (${fechaStr})*`;
    }
  }

  return `Hola ${params.tallerNombre}, te recordamos la entrega del lote *${refDesc}* (*${params.cantidad} uds*${coloresPart}) ${momento}. ¿Cómo va el avance?${firma}`;
}

export type DesempenoTaller = {
  lotesActivos: number;
  prendasActivas: number;
  lotesRecibidos: number;
  tasaCalidad: number | null;
  tasaPuntualidad: number | null;
  lotesEvaluadosPuntualidad: number;
};

export type TallerConCarga = {
  id: string;
  nombre: string;
  destacado: boolean;
  capacidad: string | null;
  lotesActivos: number;
  prendasActivas: number;
};

export function calcularDesempenoTaller(
  asignaciones: {
    estadoLote: string;
    cantidadAsignada: number;
    reprocesos?: number | null;
    mermas?: number | null;
    notasReproceso?: string | null;
    fechaEntregaEsperada?: Date | string | null;
    fechaConciliacion?: Date | string | null;
    orden?: { estado: string };
  }[]
): DesempenoTaller {
  let lotesActivos = 0;
  let prendasActivas = 0;
  let lotesRecibidos = 0;

  let totalAsignadasRecibidas = 0;
  let totalDefectos = 0;

  let lotesEvaluadosPuntualidad = 0;
  let lotesATiempo = 0;

  for (const a of asignaciones) {
    if (a.estadoLote === "ASIGNADO" && a.orden?.estado !== "ENTREGADO") {
      lotesActivos += 1;
      prendasActivas += a.cantidadAsignada;
    }

    if (a.estadoLote === "ENTREGADO" && a.cantidadAsignada > 0) {
      lotesRecibidos += 1;
      totalAsignadasRecibidas += a.cantidadAsignada;

      const ajusteMatch = a.notasReproceso?.match(/Ajuste Interno a (\d+)/i);
      const internos = ajusteMatch ? parseInt(ajusteMatch[1]) || 0 : 0;
      totalDefectos += (a.reprocesos || 0) + (a.mermas || 0) + internos;

      if (a.fechaConciliacion && a.fechaEntregaEsperada) {
        const esperada = new Date(a.fechaEntregaEsperada);
        esperada.setHours(0, 0, 0, 0);
        const recibida = new Date(a.fechaConciliacion);
        recibida.setHours(0, 0, 0, 0);
        if (!isNaN(esperada.getTime()) && !isNaN(recibida.getTime())) {
          lotesEvaluadosPuntualidad += 1;
          if (recibida.getTime() <= esperada.getTime()) {
            lotesATiempo += 1;
          }
        }
      }
    }
  }

  const tasaCalidad =
    totalAsignadasRecibidas > 0
      ? Math.max(
          0,
          Math.round(
            ((totalAsignadasRecibidas - totalDefectos) / totalAsignadasRecibidas) * 100
          )
        )
      : null;

  const tasaPuntualidad =
    lotesEvaluadosPuntualidad > 0
      ? Math.round((lotesATiempo / lotesEvaluadosPuntualidad) * 100)
      : null;

  return {
    lotesActivos,
    prendasActivas,
    lotesRecibidos,
    tasaCalidad,
    tasaPuntualidad,
    lotesEvaluadosPuntualidad,
  };
}

export function calcularPagoLote(asig: {
  cantidadAsignada: number;
  precioUnitario: number;
  mermas?: number | null;
  descuentoReproceso?: number | null;
  abonos?: { monto: number }[];
}) {
  const mermas = Math.max(0, asig.mermas || 0);
  const unidadesPagables = Math.max(0, asig.cantidadAsignada - mermas);
  const bruto = unidadesPagables * asig.precioUnitario;
  const descuento = Math.max(0, asig.descuentoReproceso || 0);
  const totalNeto = Math.max(0, bruto - descuento);
  const totalAbonado = (asig.abonos || []).reduce((sum, a) => sum + a.monto, 0);
  const saldoPendiente = Math.max(0, totalNeto - totalAbonado);
  return { unidadesPagables, bruto, descuento, totalNeto, totalAbonado, saldoPendiente };
}
