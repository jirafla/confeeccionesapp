import { prisma } from "./prisma";
import {
  EmpresaPlanFields,
  PLAN_FREE_LIMITS,
  PlanEfectivoInfo,
  RecursoLimitado,
  UPGRADE_COPY_BY_RECURSO,
  getPlanEfectivo,
  getRangoMesActual,
} from "./planes";

export interface UsoActualEmpresa {
  ordenesMesActual: number;
  totalReferencias: number;
  totalTalleres: number;
  totalClientes: number;
  totalUsuarios: number;
}

export async function getUsoActualEmpresa(
  empresaId: string,
  ahora: Date = new Date()
): Promise<UsoActualEmpresa> {
  const { inicioMes, finMes } = getRangoMesActual(ahora);

  const [
    ordenesMesActual,
    totalReferencias,
    totalTalleres,
    totalClientes,
    totalUsuarios,
  ] = await Promise.all([
    prisma.ordenProduccion.count({
      where: {
        empresaId,
        createdAt: { gte: inicioMes, lt: finMes },
      },
    }),
    prisma.referencia.count({ where: { empresaId } }),
    prisma.taller.count({ where: { empresaId } }),
    prisma.cliente.count({ where: { empresaId } }),
    prisma.usuario.count({ where: { empresaId } }),
  ]);

  return {
    ordenesMesActual,
    totalReferencias,
    totalTalleres,
    totalClientes,
    totalUsuarios,
  };
}

export function verificarEstadoCuentaActivo(empresa: EmpresaPlanFields): {
  permitido: boolean;
  error?: string;
} {
  if (empresa.estadoCuenta === "SUSPENDIDA") {
    return {
      permitido: false,
      error:
        "Tu cuenta se encuentra suspendida temporalmente. Contacta a soporte para reactivarla.",
    };
  }
  return { permitido: true };
}

export type ResultadoLimiteCreacion =
  | {
      permitido: true;
      esPremium: boolean;
      usoActual: number;
      limite: number | null;
      planInfo: PlanEfectivoInfo;
    }
  | {
      permitido: false;
      esPremium: false;
      usoActual: number;
      limite: number;
      planInfo: PlanEfectivoInfo;
      suspendida?: boolean;
      error: string;
    };

export async function verificarLimiteCreacion(
  empresa: EmpresaPlanFields & { id: string },
  recurso: RecursoLimitado
): Promise<ResultadoLimiteCreacion> {
  const planInfo = getPlanEfectivo(empresa);

  if (planInfo.esSuspendida) {
    return {
      permitido: false,
      esPremium: false,
      usoActual: 0,
      limite: 0,
      planInfo,
      suspendida: true,
      error:
        "Tu cuenta se encuentra suspendida temporalmente. Contacta a soporte para reactivarla.",
    };
  }

  if (planInfo.planEfectivo === "PREMIUM") {
    return {
      permitido: true,
      esPremium: true,
      usoActual: 0,
      limite: null,
      planInfo,
    };
  }

  let usoActual = 0;
  let limite: number = PLAN_FREE_LIMITS.ordenesPorMes;

  if (recurso === "ORDEN") {
    const { inicioMes, finMes } = getRangoMesActual();
    usoActual = await prisma.ordenProduccion.count({
      where: {
        empresaId: empresa.id,
        createdAt: { gte: inicioMes, lt: finMes },
      },
    });
    limite = PLAN_FREE_LIMITS.ordenesPorMes;
  } else if (recurso === "REFERENCIA") {
    usoActual = await prisma.referencia.count({ where: { empresaId: empresa.id } });
    limite = PLAN_FREE_LIMITS.referencias;
  } else if (recurso === "TALLER") {
    usoActual = await prisma.taller.count({ where: { empresaId: empresa.id } });
    limite = PLAN_FREE_LIMITS.talleres;
  } else if (recurso === "CLIENTE") {
    usoActual = await prisma.cliente.count({ where: { empresaId: empresa.id } });
    limite = PLAN_FREE_LIMITS.clientes;
  } else if (recurso === "USUARIO") {
    usoActual = await prisma.usuario.count({ where: { empresaId: empresa.id } });
    limite = PLAN_FREE_LIMITS.usuarios;
  }

  if (usoActual >= limite) {
    const copy = UPGRADE_COPY_BY_RECURSO[recurso];
    return {
      permitido: false,
      esPremium: false,
      usoActual,
      limite,
      planInfo,
      error: `${copy.mensajeLimite} Actualiza a Plan Premium (Mensual o Anual) para desbloquearlo sin límites.`,
    };
  }

  return {
    permitido: true,
    esPremium: false,
    usoActual,
    limite,
    planInfo,
  };
}

export function verificarAccesoFinanzas(empresa: EmpresaPlanFields): {
  permitido: boolean;
  planInfo: PlanEfectivoInfo;
  error?: string;
} {
  const planInfo = getPlanEfectivo(empresa);

  if (planInfo.esSuspendida) {
    return {
      permitido: false,
      planInfo,
      error:
        "Tu cuenta se encuentra suspendida temporalmente. Contacta a soporte para reactivarla.",
    };
  }

  if (planInfo.planEfectivo !== "PREMIUM") {
    return {
      permitido: false,
      planInfo,
      error:
        "El módulo de Finanzas está incluido en el Plan Premium. Activa tu plan Mensual o Anual para ver ganancias, flujo de caja, cobros y gastos.",
    };
  }

  return { permitido: true, planInfo };
}
