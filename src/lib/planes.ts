export const PLAN_FREE_LIMITS = {
  ordenesPorMes: 1,
  referencias: 5,
  talleres: 10,
  clientes: 1,
  usuarios: 1,
  finanzas: false,
} as const;

export type PlanTipo = "FREE" | "PREMIUM";
export type PlanCiclo = "MENSUAL" | "ANUAL" | "INDEFINIDO";
export type EstadoCuenta = "ACTIVA" | "SUSPENDIDA";
export type RecursoLimitado =
  | "ORDEN"
  | "REFERENCIA"
  | "TALLER"
  | "CLIENTE"
  | "USUARIO";

export interface EmpresaPlanFields {
  plan?: string | null;
  planCiclo?: string | null;
  estadoCuenta?: string | null;
  planActivadoEn?: Date | string | null;
  planVenceEn?: Date | string | null;
}

export interface PlanEfectivoInfo {
  planRegistrado: PlanTipo;
  planEfectivo: PlanTipo;
  planCiclo: PlanCiclo | null;
  cicloLabel: string;
  planLabel: string;
  planDetalleLabel: string;
  esSuspendida: boolean;
  estaVencido: boolean;
  venceEn: Date | null;
  diasRestantes: number | null;
}

export function getCicloLabel(ciclo?: string | null): string {
  if (ciclo === "MENSUAL") return "Mensual";
  if (ciclo === "ANUAL") return "Anual";
  if (ciclo === "INDEFINIDO") return "Indefinido";
  return "Sin vencimiento";
}

export function getPlanEfectivo(
  empresa: EmpresaPlanFields,
  ahora: Date = new Date()
): PlanEfectivoInfo {
  const planRegistrado: PlanTipo =
    empresa.plan === "PREMIUM" ? "PREMIUM" : "FREE";
  const planCiclo: PlanCiclo | null =
    empresa.planCiclo === "MENSUAL" ||
    empresa.planCiclo === "ANUAL" ||
    empresa.planCiclo === "INDEFINIDO"
      ? empresa.planCiclo
      : planRegistrado === "PREMIUM"
      ? "INDEFINIDO"
      : null;

  const esSuspendida = empresa.estadoCuenta === "SUSPENDIDA";
  const venceRaw = empresa.planVenceEn ? new Date(empresa.planVenceEn) : null;
  const venceEn = venceRaw && !isNaN(venceRaw.getTime()) ? venceRaw : null;

  if (planRegistrado === "PREMIUM" && venceEn) {
    const diffMs = venceEn.getTime() - ahora.getTime();
    if (diffMs < 0) {
      return {
        planRegistrado,
        planEfectivo: "FREE",
        planCiclo,
        cicloLabel: getCicloLabel(planCiclo),
        planLabel: "Plan Free",
        planDetalleLabel: "Premium vencido (en modo Free)",
        esSuspendida,
        estaVencido: true,
        venceEn,
        diasRestantes: 0,
      };
    }

    const diasRestantes = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    const cicloLabel = getCicloLabel(planCiclo);
    return {
      planRegistrado,
      planEfectivo: "PREMIUM",
      planCiclo,
      cicloLabel,
      planLabel: "Plan Premium",
      planDetalleLabel: `Plan Premium · ${cicloLabel}`,
      esSuspendida,
      estaVencido: false,
      venceEn,
      diasRestantes,
    };
  }

  if (planRegistrado === "PREMIUM") {
    const cicloLabel = getCicloLabel(planCiclo || "INDEFINIDO");
    return {
      planRegistrado,
      planEfectivo: "PREMIUM",
      planCiclo: planCiclo || "INDEFINIDO",
      cicloLabel,
      planLabel: "Plan Premium",
      planDetalleLabel: `Plan Premium · ${cicloLabel}`,
      esSuspendida,
      estaVencido: false,
      venceEn: null,
      diasRestantes: null,
    };
  }

  return {
    planRegistrado: "FREE",
    planEfectivo: "FREE",
    planCiclo: null,
    cicloLabel: "Free",
    planLabel: "Plan Free",
    planDetalleLabel: "Plan Free",
    esSuspendida,
    estaVencido: false,
    venceEn: null,
    diasRestantes: null,
  };
}

export function getRangoMesActual(ahora: Date = new Date()) {
  const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1, 0, 0, 0, 0);
  const finMes = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 1, 0, 0, 0, 0);
  return { inicioMes, finMes };
}

export const UPGRADE_COPY_BY_RECURSO: Record<
  RecursoLimitado,
  {
    recursoLabel: string;
    titulo: string;
    subtitulo: string;
    mensajeLimite: string;
    beneficios: string[];
  }
> = {
  ORDEN: {
    recursoLabel: "Órdenes de producción",
    titulo: "Produce sin límites mensuales con tu Plan Premium",
    subtitulo:
      "Ya usaste tu orden mensual incluida en el Plan Free. Activa Premium en modalidad Mensual o Anual y crea todas las órdenes que necesite tu taller.",
    mensajeLimite: `Alcanzaste el límite del Plan Free (${PLAN_FREE_LIMITS.ordenesPorMes} orden de producción al mes).`,
    beneficios: [
      "Órdenes de producción ilimitadas cada mes",
      "Control de finanzas, flujo de caja y resumen de ganancias",
      "Referencias, talleres y clientes sin topes",
      "Exportación a Excel y PDF profesional de órdenes y liquidaciones",
    ],
  },
  REFERENCIA: {
    recursoLabel: "Referencias",
    titulo: "Amplía tu catálogo de referencias con Plan Premium",
    subtitulo:
      "El Plan Free permite hasta 5 referencias de prueba. Con Premium registras todo tu catálogo de prendas, telas, insumos y moldes Optitex.",
    mensajeLimite: `Alcanzaste el límite de ${PLAN_FREE_LIMITS.referencias} referencias del Plan Free.`,
    beneficios: [
      "Catálogo ilimitado de referencias, fichas técnicas y Optitex",
      "Cálculo automático de telas e insumos por lote enviado a taller",
      "Órdenes de producción ilimitadas sin restricciones mensuales",
      "Control de costos, precio de venta y utilidad por prenda en Finanzas",
    ],
  },
  TALLER: {
    recursoLabel: "Talleres",
    titulo: "Escala tu red de talleres satélites con Plan Premium",
    subtitulo:
      "Ya registraste los 10 talleres del Plan Free. Pasa a Premium Mensual o Anual para centralizar toda tu capacidad de confección.",
    mensajeLimite: `Alcanzaste el límite de ${PLAN_FREE_LIMITS.talleres} talleres del Plan Free.`,
    beneficios: [
      "Talleres satélites ilimitados con control de carga y puntualidad",
      "Cuentas por pagar, abonos y liquidación PDF por taller",
      "Módulo completo de Finanzas para controlar pagos y gastos",
      "Trabajo en equipo con roles para supervisores y operadores",
    ],
  },
  CLIENTE: {
    recursoLabel: "Clientes",
    titulo: "Gestiona todos tus clientes y cobros con Plan Premium",
    subtitulo:
      "El Plan Free incluye 1 cliente de prueba. Con Premium administras todas tus marcas comerciales y sus cuentas por cobrar.",
    mensajeLimite: `Alcanzaste el límite de ${PLAN_FREE_LIMITS.clientes} cliente del Plan Free.`,
    beneficios: [
      "Clientes y marcas ilimitados asociados a tus órdenes",
      "Seguimiento de cobros, anticipos y cartera pendiente por cliente",
      "Resumen de ganancias reales por período y exportación a Excel",
      "Órdenes, referencias y talleres sin límite",
    ],
  },
  USUARIO: {
    recursoLabel: "Equipo y usuarios",
    titulo: "Trabaja en equipo con control de permisos en Plan Premium",
    subtitulo:
      "En el Plan Free el acceso es individual (1 usuario). Actualiza a Premium para invitar colaboradores con el rol exacto que necesitan.",
    mensajeLimite: `El Plan Free permite máximo ${PLAN_FREE_LIMITS.usuarios} usuario (sin invitaciones a colaboradores).`,
    beneficios: [
      "Invita supervisores y operadores sin exponer costos ni finanzas",
      "Cada colaborador entra con su propio correo y contraseña",
      "Control total de producción y lotes en tiempo real entre todo el equipo",
      "Acceso completo al módulo de Finanzas para Administradores y Supervisores",
    ],
  },
};

export const FINANZAS_PREMIUM_BENEFICIOS = [
  {
    id: "ganancias",
    titulo: "Resumen de ganancias y rentabilidad",
    desc: "Visualiza ventas entregadas, costos reales de producción y margen bruto mes a mes.",
  },
  {
    id: "flujo",
    titulo: "Flujo de caja de los últimos 6 meses",
    desc: "Compara ingresos cobrados frente a pagos a talleres y gastos en un tablero claro.",
  },
  {
    id: "cobros",
    titulo: "Cobros a clientes y cartera pendiente",
    desc: "Registra anticipos, abonos por método de pago y detecta rápido saldos por cobrar.",
  },
  {
    id: "pagos",
    titulo: "Cuentas por pagar a talleres",
    desc: "Controla exactamente cuánto debes a cada taller satélite y abona por lote recibido.",
  },
  {
    id: "gastos",
    titulo: "Gastos operativos clasificados",
    desc: "Lleva arriendo, nómina, transporte, servicios e insumos generales en un solo lugar.",
  },
  {
    id: "excel",
    titulo: "Exportación contable a Excel (.xlsx)",
    desc: "Descarga el reporte financiero completo de cualquier período listo para tu contador.",
  },
] as const;

export const PLAN_PREMIUM_BENEFICIOS_GENERALES = [
  "Órdenes de producción ilimitadas cada mes",
  "Referencias, talleres y clientes sin límites",
  "Módulo completo de Finanzas: ganancias, flujo de caja, cobros, pagos y gastos",
  "Equipo multiusuario con roles (Administrador, Supervisor y Operador)",
  "Exportación a Excel (.xlsx) y remisiones/liquidaciones en PDF",
  "Activación remota inmediata en plan Mensual o Anual sin perder tus datos",
] as const;

export function getSoporteWhatsAppUrl(params: {
  empresaNombre: string;
  empresaId: string;
  motivo?: string;
}): string {
  const raw = (process.env.NEXT_PUBLIC_SOPORTE_WHATSAPP || "").trim();
  const digits = raw.replace(/\D/g, "");
  const waNumber =
    digits.length === 10 && digits.startsWith("3") ? `57${digits}` : digits;

  const texto = [
    `Hola! Quiero activar el *Plan Premium* en Confección para mi empresa *${params.empresaNombre}*.`,
    `ID de comercio: ${params.empresaId}`,
    params.motivo ? `Motivo: ${params.motivo}` : "Me interesa conocer las opciones Mensual y Anual.",
  ].join("\n");

  const encoded = encodeURIComponent(texto);
  return waNumber ? `https://wa.me/${waNumber}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
