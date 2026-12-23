import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus, ChevronRight, Factory } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import { requireAuth } from "@/lib/auth";
import { canViewCosts } from "@/lib/permissions";
import ImageLightbox from "@/components/ImageLightbox";
import OrdenesFiltros from "@/components/OrdenesFiltros";
import OrdenesKanban, { OrdenKanbanItem } from "@/components/OrdenesKanban";
import {
  calcularVariantesDisponiblesOrden,
  estadoOrden,
  nombreOrden,
  parseInsumos,
  parseInsumosColores,
  parseVariantes,
} from "@/lib/ordenes";
import { TallerConCarga, getEstadoFechaLote } from "@/lib/talleres";
import {
  PLAN_FREE_LIMITS,
  getPlanEfectivo,
} from "@/lib/planes";
import { APP_TIMEZONE, getRangoMesActualColombia } from "@/lib/dates";
import QuotaStripFree from "@/components/QuotaStripFree";
import type { Prisma } from "@prisma/client";

const NOMBRES_MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

const fmtFechaCorta = (d: Date) =>
  d.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    timeZone: APP_TIMEZONE,
  });

export default async function Ordenes({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    cliente?: string;
    estado?: string;
    vista?: string;
  }>;
}) {
  const [{ user, empresa }, query] = await Promise.all([
    requireAuth(),
    searchParams,
  ]);
  const planInfo = getPlanEfectivo(empresa);
  const mostrarPrecios = canViewCosts(user.rol);
  const q = (query.q || "").trim();
  const clienteId = query.cliente || "";
  const vista: "lista" | "tablero" =
    query.vista === "tablero" ? "tablero" : "lista";
  const estadoFiltro = vista === "tablero" ? "" : query.estado || "";

  const { inicioMes, finMes, mes: mesActualNum } = getRangoMesActualColombia();
  const nombreMesActual = NOMBRES_MESES[mesActualNum - 1];

  // Permite buscar por nombre de orden: "5370-2" => referencia 5370, consecutivo 2
  const textoFiltros: Prisma.OrdenProduccionWhereInput[] = [];
  if (q) {
    textoFiltros.push(
      { cliente: { nombre: { contains: q, mode: "insensitive" } } },
      { referencia: { codigo: { contains: q, mode: "insensitive" } } }
    );
    const match = q.match(/^(.+)-(\d+)$/);
    if (match) {
      const consec = parseInt(match[2], 10);
      if (consec > 0 && consec <= 2147483647) {
        textoFiltros.push({
          referencia: { codigo: { equals: match[1], mode: "insensitive" } },
          consecutivo: consec,
        });
      }
    }
  }

  const baseWhere: Prisma.OrdenProduccionWhereInput = {
    empresaId: empresa.id,
    ...(clienteId ? { clienteId } : {}),
    ...(textoFiltros.length ? { OR: textoFiltros } : {}),
  };

  const clientesQuery = prisma.cliente.findMany({
    where: { empresaId: empresa.id },
    select: { id: true, nombre: true },
    orderBy: { nombre: "asc" },
  });
  const cuotaQuery =
    planInfo.planEfectivo === "FREE"
      ? prisma.ordenProduccion.count({
          where: {
            empresaId: empresa.id,
            createdAt: { gte: inicioMes, lt: finMes },
          },
        })
      : Promise.resolve(0);

  if (vista === "tablero") {
    const [
      clientes,
      ordenesMesActual,
      ordenesRaw,
      talleres,
      lotesActivosEmpresa,
      totalEntregadasHistorico,
    ] = await Promise.all([
      clientesQuery,
      cuotaQuery,
      prisma.ordenProduccion.findMany({
        where: {
          AND: [
            baseWhere,
            {
              OR: [
                { estado: { in: ["CORTE", "CONFECCION"] } },
                {
                  estado: "ENTREGADO",
                  fechaEntregado: { gte: inicioMes, lt: finMes },
                },
                {
                  estado: "ENTREGADO",
                  fechaEntregado: null,
                  updatedAt: { gte: inicioMes, lt: finMes },
                },
              ],
            },
          ],
        },
        select: {
          id: true,
          consecutivo: true,
          estado: true,
          cantidadTotal: true,
          coloresDetalles: true,
          insumosColores: true,
          createdAt: true,
          fechaEntregado: true,
          cliente: { select: { nombre: true } },
          referencia: {
            select: {
              codigo: true,
              nombrePrenda: true,
              disenoArchivoUrl: true,
              insumosDetalles: true,
            },
          },
          entregas: { select: { cantidad: true } },
          asignaciones: {
            select: {
              id: true,
              tallerId: true,
              cantidadAsignada: true,
              cantidadBuena: true,
              reprocesos: true,
              mermas: true,
              coloresAsignados: true,
              estadoLote: true,
              esReproceso: true,
              fechaEntregaEsperada: true,
              taller: { select: { nombre: true } },
            },
            orderBy: { createdAt: "desc" },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.taller.findMany({
        where: { empresaId: empresa.id },
        select: { id: true, nombre: true, destacado: true, capacidad: true },
        orderBy: [{ destacado: "desc" }, { nombre: "asc" }],
      }),
      prisma.asignacion.findMany({
        where: {
          empresaId: empresa.id,
          estadoLote: "ASIGNADO",
          orden: { estado: { not: "ENTREGADO" } },
        },
        select: { tallerId: true, cantidadAsignada: true },
      }),
      prisma.ordenProduccion.count({
        where: {
          AND: [baseWhere, { estado: "ENTREGADO" }],
        },
      }),
    ]);

    const cargaMap = new Map<string, { lotes: number; prendas: number }>();
    for (const l of lotesActivosEmpresa) {
      const actual = cargaMap.get(l.tallerId) || { lotes: 0, prendas: 0 };
      actual.lotes += 1;
      actual.prendas += l.cantidadAsignada;
      cargaMap.set(l.tallerId, actual);
    }

    const talleresConCarga: TallerConCarga[] = talleres.map((t) => {
      const c = cargaMap.get(t.id) || { lotes: 0, prendas: 0 };
      return {
        id: t.id,
        nombre: t.nombre,
        destacado: t.destacado,
        capacidad: t.capacidad,
        lotesActivos: c.lotes,
        prendasActivas: c.prendas,
      };
    });

    const ordenesKanban: OrdenKanbanItem[] = ordenesRaw.map((orden) => {
      const variantes = parseVariantes(orden.coloresDetalles);
      const insumos = parseInsumos(orden.referencia.insumosDetalles);
      const insumosOverrides = parseInsumosColores(orden.insumosColores);
      const variantesDisponibles = calcularVariantesDisponiblesOrden(
        variantes,
        orden.asignaciones
      );

      const asignadas = orden.asignaciones
        .filter((a) => !a.esReproceso)
        .reduce((sum, a) => sum + a.cantidadAsignada, 0);
      const pendientesPorAsignar = Math.max(0, orden.cantidadTotal - asignadas);
      const buenas = orden.asignaciones.reduce(
        (sum, a) => sum + (a.cantidadBuena || 0),
        0
      );
      const reprocesos = orden.asignaciones.reduce(
        (sum, a) => sum + (a.reprocesos || 0),
        0
      );
      const mermas = orden.asignaciones.reduce(
        (sum, a) => sum + (a.mermas || 0),
        0
      );
      const entregadasAlCliente = orden.entregas.reduce(
        (sum, e) => sum + e.cantidad,
        0
      );
      const disponiblesParaEntregar = Math.max(0, buenas - entregadasAlCliente);
      const lotesPendientes = orden.asignaciones.filter(
        (a) => a.estadoLote !== "ENTREGADO"
      ).length;

      const talleresMap = new Map<
        string,
        { nombre: string; cantidad: number; pendientes: number }
      >();
      for (const a of orden.asignaciones) {
        if (a.esReproceso) continue;
        const curr = talleresMap.get(a.tallerId) || {
          nombre: a.taller.nombre,
          cantidad: 0,
          pendientes: 0,
        };
        curr.cantidad += a.cantidadAsignada;
        if (a.estadoLote === "ASIGNADO") curr.pendientes += 1;
        talleresMap.set(a.tallerId, curr);
      }

      const lotesActivos =
        orden.estado === "CONFECCION"
          ? orden.asignaciones.filter((a) => a.estadoLote === "ASIGNADO")
          : [];
      const loteMasUrgente = lotesActivos
        .filter((a) => Boolean(a.fechaEntregaEsperada))
        .slice()
        .sort(
          (a, b) =>
            new Date(a.fechaEntregaEsperada!).getTime() -
            new Date(b.fechaEntregaEsperada!).getTime()
        )[0];
      const estadoFechaUrgente = loteMasUrgente
        ? getEstadoFechaLote(
            loteMasUrgente.fechaEntregaEsperada,
            loteMasUrgente.estadoLote
          )
        : null;

      return {
        id: orden.id,
        nombre: nombreOrden(orden),
        referenciaCodigo: orden.referencia.codigo,
        prendaNombre: orden.referencia.nombrePrenda || null,
        disenoArchivoUrl: orden.referencia.disenoArchivoUrl || null,
        clienteNombre: orden.cliente.nombre,
        estado: orden.estado,
        cantidadTotal: orden.cantidadTotal,
        fechaCreacionStr: fmtFechaCorta(orden.createdAt),
        fechaEntregadoStr: orden.fechaEntregado
          ? fmtFechaCorta(orden.fechaEntregado)
          : null,
        variantes,
        insumos,
        variantesDisponibles,
        insumosOverrides,
        asignadas,
        pendientesPorAsignar,
        buenas,
        reprocesos,
        mermas,
        entregadasAlCliente,
        disponiblesParaEntregar,
        lotesPendientes,
        tieneAsignaciones: orden.asignaciones.length > 0,
        talleresResumen: Array.from(talleresMap.values()),
        estadoFechaUrgente: estadoFechaUrgente
          ? {
              label: estadoFechaUrgente.label,
              badgeClass: estadoFechaUrgente.badgeClass,
              dotClass: estadoFechaUrgente.dotClass,
              urgent: estadoFechaUrgente.urgent,
            }
          : null,
      };
    });

    return (
      <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-500">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Órdenes
            </h1>
            <p className="text-sm text-slate-500">
              {ordenesKanban.length}{" "}
              {ordenesKanban.length === 1 ? "orden visible" : "órdenes visibles"} en
              tablero
            </p>
          </div>
          <Link
            href="/ordenes/nuevo"
            title="Nueva Orden"
            aria-label="Nueva Orden"
            className="bg-blue-600 text-white p-2.5 sm:px-5 sm:py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all shadow-sm flex items-center justify-center shrink-0 gap-2"
          >
            <Plus className="w-5 h-5 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">Nueva Orden</span>
          </Link>
        </div>

        <OrdenesFiltros
          q={q}
          clienteId={clienteId}
          estadoFiltro={estadoFiltro}
          clientes={clientes}
          vista="tablero"
        />

        {planInfo.planEfectivo === "FREE" && (
          <QuotaStripFree
            label="Órdenes este mes"
            usado={ordenesMesActual}
            limite={PLAN_FREE_LIMITS.ordenesPorMes}
          />
        )}

        <OrdenesKanban
          ordenes={ordenesKanban}
          talleres={talleresConCarga}
          mostrarPrecios={mostrarPrecios}
          totalEntregadasHistorico={totalEntregadasHistorico}
          nombreMesActual={nombreMesActual}
        />
      </div>
    );
  }

  const [clientes, ordenesMesActual, ordenes] = await Promise.all([
    clientesQuery,
    cuotaQuery,
    prisma.ordenProduccion.findMany({
      where: {
        ...baseWhere,
        ...(estadoFiltro ? { estado: estadoFiltro } : {}),
      },
      select: {
        id: true,
        consecutivo: true,
        estado: true,
        cantidadTotal: true,
        coloresDetalles: true,
        createdAt: true,
        cliente: { select: { nombre: true } },
        referencia: {
          select: {
            codigo: true,
            nombrePrenda: true,
            disenoArchivoUrl: true,
          },
        },
        asignaciones: {
          select: {
            cantidadAsignada: true,
            cantidadBuena: true,
            estadoLote: true,
            fechaEntregaEsperada: true,
            taller: { select: { nombre: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Órdenes
          </h1>
          <p className="text-sm text-slate-500">
            {ordenes.length} {ordenes.length === 1 ? "orden" : "órdenes"}
          </p>
        </div>
        <Link
          href="/ordenes/nuevo"
          title="Nueva Orden"
          aria-label="Nueva Orden"
          className="bg-blue-600 text-white p-2.5 sm:px-5 sm:py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all shadow-sm flex items-center justify-center shrink-0 gap-2"
        >
          <Plus className="w-5 h-5 sm:w-4 sm:h-4" />
          <span className="hidden sm:inline">Nueva Orden</span>
        </Link>
      </div>

      <OrdenesFiltros
        q={q}
        clienteId={clienteId}
        estadoFiltro={estadoFiltro}
        clientes={clientes}
        vista="lista"
      />

      {planInfo.planEfectivo === "FREE" && (
        <QuotaStripFree
          label="Órdenes este mes"
          usado={ordenesMesActual}
          limite={PLAN_FREE_LIMITS.ordenesPorMes}
        />
      )}

      <div className="grid grid-cols-1 gap-3 sm:gap-4">
        {ordenes.map((orden) => {
          const asignadas = orden.asignaciones.reduce(
            (sum, a) => sum + a.cantidadAsignada,
            0
          );
          const buenas = orden.asignaciones.reduce(
            (sum, a) => sum + (a.cantidadBuena || 0),
            0
          );
          const pct = Math.round(
            ((orden.estado === "CORTE" ? 0 : buenas) / orden.cantidadTotal) * 100
          );
          const estado = estadoOrden(orden.estado);
          const nombre = nombreOrden(orden);
          const variantes = parseVariantes(orden.coloresDetalles);
          const fechaCreacion = fmtFechaCorta(orden.createdAt);
          const lotesActivos =
            orden.estado === "CONFECCION"
              ? orden.asignaciones.filter((a) => a.estadoLote === "ASIGNADO")
              : [];
          const talleresActivos = Array.from(
            new Set(lotesActivos.map((a) => a.taller.nombre))
          );
          const loteMasUrgente = lotesActivos
            .filter((a) => Boolean(a.fechaEntregaEsperada))
            .slice()
            .sort(
              (a, b) =>
                new Date(a.fechaEntregaEsperada!).getTime() -
                new Date(b.fechaEntregaEsperada!).getTime()
            )[0];
          const estadoFechaUrgente = loteMasUrgente
            ? getEstadoFechaLote(
                loteMasUrgente.fechaEntregaEsperada,
                loteMasUrgente.estadoLote
              )
            : null;

          return (
            <Link key={orden.id} href={`/ordenes/${orden.id}`} className="block group">
              <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200/70 group-hover:border-blue-300 group-hover:shadow-md transition-all">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden shrink-0 border border-slate-100">
                    {orden.referencia.disenoArchivoUrl ? (
                      <ImageLightbox
                        src={orden.referencia.disenoArchivoUrl}
                        alt=""
                        className="w-full h-full"
                      />
                    ) : (
                      <div className="w-full h-full bg-slate-100 flex items-center justify-center px-1">
                        <span className="text-xs text-slate-400 font-bold uppercase truncate">
                          {orden.referencia.codigo.slice(0, 4)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2
                        className="text-base sm:text-lg font-black text-slate-900 group-hover:text-blue-600 transition-colors truncate"
                        title={nombre}
                      >
                        {nombre}
                      </h2>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-bold rounded-full shrink-0 ${estado.badge}`}
                      >
                        {estado.label}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-500 font-medium truncate">
                      {orden.cliente.nombre}{" "}
                      <span className="text-slate-300">•</span>{" "}
                      <span className="text-slate-400">{fechaCreacion}</span>
                    </p>

                    {variantes.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 mt-1.5">
                        {variantes.slice(0, 4).map((v, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100/90 text-[11px] font-semibold text-slate-700 max-w-[140px] truncate"
                          >
                            {v.cantidad !== null && (
                              <span className="font-bold text-slate-900">
                                {v.cantidad}x
                              </span>
                            )}
                            <span className="truncate">{v.detalle}</span>
                          </span>
                        ))}
                        {variantes.length > 4 && (
                          <span className="text-[10px] font-bold text-slate-400 px-1.5">
                            +{variantes.length - 4} más
                          </span>
                        )}
                      </div>
                    )}

                    {talleresActivos.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        {talleresActivos.slice(0, 2).map((tNombre, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50/80 text-blue-700 text-[11px] font-semibold max-w-[160px] truncate"
                          >
                            <Factory className="w-3 h-3 shrink-0" />
                            <span className="truncate">{tNombre}</span>
                          </span>
                        ))}
                        {talleresActivos.length > 2 && (
                          <span className="text-[10px] font-bold text-slate-400 px-1">
                            +{talleresActivos.length - 2} taller(es)
                          </span>
                        )}
                        {estadoFechaUrgente?.urgent && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${estadoFechaUrgente.badgeClass}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${estadoFechaUrgente.dotClass}`}
                            />
                            {estadoFechaUrgente.label}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Progreso compacto en móvil */}
                    <div className="sm:hidden mt-2 flex items-center gap-2">
                      <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-1.5 rounded-full ${estado.dot}`}
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        ></div>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                        {orden.cantidadTotal} uds
                      </span>
                    </div>
                  </div>

                  <div className="hidden sm:block w-52 shrink-0">
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-500">Asignadas</span>
                      <span className="text-slate-900">
                        {asignadas} / {orden.cantidadTotal}
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 mb-1.5 overflow-hidden">
                      <div
                        className="bg-blue-500 h-1.5 rounded-full"
                        style={{
                          width: `${Math.min(
                            Math.round((asignadas / orden.cantidadTotal) * 100),
                            100
                          )}%`,
                        }}
                      ></div>
                    </div>
                    <p className="text-[11px] font-medium text-slate-500 text-right">
                      {buenas} recibidas de talleres
                    </p>
                  </div>

                  <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-blue-500 shrink-0 transition-colors" />
                </div>
              </div>
            </Link>
          );
        })}

        {ordenes.length === 0 && (
          <EmptyState
            icon="ordenes"
            title="Sin órdenes"
            description={
              q || clienteId || estadoFiltro
                ? "No encontramos órdenes con esos filtros."
                : "Aún no has registrado ninguna orden de producción."
            }
            actionLabel="Nueva Orden"
            actionHref="/ordenes/nuevo"
          />
        )}
      </div>
    </div>
  );
}
