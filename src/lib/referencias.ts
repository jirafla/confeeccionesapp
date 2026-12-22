export type EstadoAprobacionReferencia =
  | "POR_APROBACION"
  | "APROBADA"
  | "NO_APROBADA";

export const ESTADO_APROBACION_INFO: Record<
  EstadoAprobacionReferencia,
  {
    label: string;
    shortLabel: string;
    description: string;
    badge: string;
    dot: string;
  }
> = {
  POR_APROBACION: {
    label: "Por aprobación",
    shortLabel: "Por aprobar",
    description: "Pendiente de visto bueno del cliente. No permite crear órdenes todavía.",
    badge: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
    dot: "bg-amber-500",
  },
  APROBADA: {
    label: "Aprobada",
    shortLabel: "Aprobada",
    description: "Aprobada por el cliente y habilitada para crear órdenes de producción.",
    badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    dot: "bg-emerald-500",
  },
  NO_APROBADA: {
    label: "No aprobada",
    shortLabel: "No aprobada",
    description: "Descartada por el cliente. Se conserva en el historial de no aprobadas.",
    badge: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
    dot: "bg-rose-500",
  },
};

export function getEstadoAprobacionInfo(estado?: string | null) {
  if (
    estado === "POR_APROBACION" ||
    estado === "APROBADA" ||
    estado === "NO_APROBADA"
  ) {
    return ESTADO_APROBACION_INFO[estado];
  }
  return ESTADO_APROBACION_INFO.APROBADA;
}

export function esReferenciaAprobada(estado?: string | null): boolean {
  return estado === "APROBADA";
}
