import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/superadmin";
import { getPlanEfectivo, getRangoMesActual } from "@/lib/planes";
import BackofficeClient from "./BackofficeClient";
import { BackofficeComercioItem } from "./GestionarPlanModal";

export default async function BackofficePage() {
  await requireSuperAdmin();
  const { inicioMes, finMes } = getRangoMesActual();

  const [empresas, ordenesMesPorEmpresa] = await Promise.all([
    prisma.empresa.findMany({
      include: {
        usuarios: {
          select: {
            email: true,
            nombre: true,
            rol: true,
            createdAt: true,
          },
          orderBy: { createdAt: "asc" },
        },
        _count: {
          select: {
            usuarios: true,
            talleres: true,
            clientes: true,
            referencias: true,
            ordenes: true,
          },
        },
        cambiosPlan: {
          orderBy: { createdAt: "desc" },
          take: 8,
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.ordenProduccion.groupBy({
      by: ["empresaId"],
      where: {
        createdAt: { gte: inicioMes, lt: finMes },
      },
      _count: { id: true },
    }),
  ]);

  const ordenesMesMap = new Map<string, number>();
  for (const row of ordenesMesPorEmpresa) {
    ordenesMesMap.set(row.empresaId, row._count.id);
  }

  const comercios: BackofficeComercioItem[] = empresas.map((emp) => {
    const planInfo = getPlanEfectivo(emp);
    const adminPrincipal =
      emp.usuarios.find((u) => u.rol === "ADMIN") || emp.usuarios[0] || null;

    return {
      id: emp.id,
      nombre: emp.nombre,
      nit: emp.nit,
      createdAtIso: emp.createdAt.toISOString(),
      adminEmail: adminPrincipal?.email || null,
      adminNombre: adminPrincipal?.nombre || null,
      planRegistrado: planInfo.planRegistrado,
      planEfectivo: planInfo.planEfectivo,
      planCiclo: planInfo.planCiclo,
      estadoCuenta: emp.estadoCuenta === "SUSPENDIDA" ? "SUSPENDIDA" : "ACTIVA",
      estaVencido: planInfo.estaVencido,
      venceEnIso: emp.planVenceEn ? emp.planVenceEn.toISOString() : null,
      diasRestantes: planInfo.diasRestantes,
      notaBackoffice: emp.notaBackoffice,
      uso: {
        ordenesMes: ordenesMesMap.get(emp.id) || 0,
        ordenesTotal: emp._count.ordenes,
        referencias: emp._count.referencias,
        talleres: emp._count.talleres,
        clientes: emp._count.clientes,
        usuarios: emp._count.usuarios,
      },
      cambiosPlan: emp.cambiosPlan.map((log) => ({
        id: log.id,
        planAnterior: log.planAnterior,
        planNuevo: log.planNuevo,
        planCiclo: log.planCiclo,
        estadoNuevo: log.estadoNuevo,
        venceEnIso: log.venceEn ? log.venceEn.toISOString() : null,
        actorEmail: log.actorEmail,
        nota: log.nota,
        createdAtIso: log.createdAt.toISOString(),
      })),
    };
  });

  return <BackofficeClient comercios={comercios} />;
}
