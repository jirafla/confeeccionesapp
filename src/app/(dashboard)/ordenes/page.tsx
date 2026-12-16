import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus, ChevronRight, Factory } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import { requireAuth } from "@/lib/auth";
import ImageLightbox from "@/components/ImageLightbox";
import OrdenesFiltros from "@/components/OrdenesFiltros";
import { nombreOrden, estadoOrden, parseVariantes } from "@/lib/ordenes";
import { getEstadoFechaLote } from "@/lib/talleres";
import {
  PLAN_FREE_LIMITS,
  getPlanEfectivo,
  getRangoMesActual,
} from "@/lib/planes";
import QuotaStripFree from "@/components/QuotaStripFree";
import type { Prisma } from "@prisma/client";

export default async function Ordenes({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cliente?: string; estado?: string }>;
}) {
  const { empresa } = await requireAuth();
  const planInfo = getPlanEfectivo(empresa);
  const query = await searchParams;
  const q = (query.q || "").trim();
  const clienteId = query.cliente || "";
  const estadoFiltro = query.estado || "";

  const { inicioMes, finMes } = getRangoMesActual();

  const [clientes, ordenesMesActual] = await Promise.all([
    prisma.cliente.findMany({
      where: { empresaId: empresa.id },
      orderBy: { nombre: 'asc' }
    }),
    planInfo.planEfectivo === "FREE"
      ? prisma.ordenProduccion.count({
          where: {
            empresaId: empresa.id,
            createdAt: { gte: inicioMes, lt: finMes },
          },
        })
      : Promise.resolve(0),
  ]);

  // Permite buscar por nombre de orden: "5370-2" => referencia 5370, consecutivo 2
  const textoFiltros: Prisma.OrdenProduccionWhereInput[] = [];
  if (q) {
    textoFiltros.push(
      { cliente: { nombre: { contains: q, mode: 'insensitive' } } },
      { referencia: { codigo: { contains: q, mode: 'insensitive' } } }
    );
    const match = q.match(/^(.+)-(\d+)$/);
    if (match) {
      textoFiltros.push({
        referencia: { codigo: { equals: match[1], mode: 'insensitive' } },
        consecutivo: parseInt(match[2])
      });
    }
  }

  const ordenes = await prisma.ordenProduccion.findMany({
    where: {
      empresaId: empresa.id,
      ...(clienteId ? { clienteId } : {}),
      ...(estadoFiltro ? { estado: estadoFiltro } : {}),
      ...(textoFiltros.length ? { OR: textoFiltros } : {})
    },
    include: {
      cliente: true,
      referencia: true,
      asignaciones: {
        include: { taller: true }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  return (
    <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Órdenes</h1>
          <p className="text-sm text-slate-500">{ordenes.length} {ordenes.length === 1 ? "orden" : "órdenes"}</p>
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
          const asignadas = orden.asignaciones.reduce((sum, a) => sum + a.cantidadAsignada, 0);
          const buenas = orden.asignaciones.reduce((sum, a) => sum + (a.cantidadBuena || 0), 0);
          const pct = Math.round(((orden.estado === 'CORTE' ? 0 : buenas) / orden.cantidadTotal) * 100);
          const estado = estadoOrden(orden.estado);
          const nombre = nombreOrden(orden);
          const variantes = parseVariantes(orden.coloresDetalles);
          const fechaCreacion = orden.createdAt.toLocaleDateString("es-CO", { day: "2-digit", month: "short" });
          const lotesActivos = orden.estado === "CONFECCION"
            ? orden.asignaciones.filter((a) => a.estadoLote === "ASIGNADO")
            : [];
          const talleresActivos = Array.from(new Set(lotesActivos.map((a) => a.taller.nombre)));
          const loteMasUrgente = lotesActivos
            .filter((a) => Boolean(a.fechaEntregaEsperada))
            .slice()
            .sort(
              (a, b) =>
                new Date(a.fechaEntregaEsperada!).getTime() -
                new Date(b.fechaEntregaEsperada!).getTime()
            )[0];
          const estadoFechaUrgente = loteMasUrgente
            ? getEstadoFechaLote(loteMasUrgente.fechaEntregaEsperada, loteMasUrgente.estadoLote)
            : null;

          return (
            <Link key={orden.id} href={`/ordenes/${orden.id}`} className="block group">
              <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200/70 group-hover:border-blue-300 group-hover:shadow-md transition-all">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden shrink-0 border border-slate-100">
                    {orden.referencia.disenoArchivoUrl ? (
                      <ImageLightbox src={orden.referencia.disenoArchivoUrl} alt="" className="w-full h-full" />
                    ) : (
                      <div className="w-full h-full bg-slate-100 flex items-center justify-center px-1">
                        <span className="text-xs text-slate-400 font-bold uppercase truncate">{orden.referencia.codigo.slice(0, 4)}</span>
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
                      <span className={`px-2 py-0.5 text-[11px] font-bold rounded-full shrink-0 ${estado.badge}`}>{estado.label}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-500 font-medium truncate">
                      {orden.cliente.nombre} <span className="text-slate-300">•</span> <span className="text-slate-400">{fechaCreacion}</span>
                    </p>

                    {variantes.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 mt-1.5">
                        {variantes.slice(0, 4).map((v, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100/90 text-[11px] font-semibold text-slate-700 max-w-[140px] truncate"
                          >
                            {v.cantidad !== null && <span className="font-bold text-slate-900">{v.cantidad}x</span>}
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
                            <span className={`w-1.5 h-1.5 rounded-full ${estadoFechaUrgente.dotClass}`} />
                            {estadoFechaUrgente.label}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Progreso compacto en móvil */}
                    <div className="sm:hidden mt-2 flex items-center gap-2">
                      <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div className={`h-1.5 rounded-full ${estado.dot}`} style={{ width: `${Math.min(pct, 100)}%` }}></div>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">{orden.cantidadTotal} uds</span>
                    </div>
                  </div>

                  <div className="hidden sm:block w-52 shrink-0">
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-500">Asignadas</span>
                      <span className="text-slate-900">{asignadas} / {orden.cantidadTotal}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 mb-1.5 overflow-hidden">
                      <div className="bg-blue-500 h-1.5 rounded-full" style={{ width: `${Math.min(Math.round((asignadas / orden.cantidadTotal) * 100), 100)}%` }}></div>
                    </div>
                    <p className="text-[11px] font-medium text-slate-500 text-right">{buenas} recibidas de talleres</p>
                  </div>

                  <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-blue-500 shrink-0 transition-colors" />
                </div>
              </div>
            </Link>
          );
        })}

        {ordenes.length === 0 && (
          <EmptyState
            title="Sin órdenes"
            description={q || clienteId || estadoFiltro ? "No encontramos órdenes con esos filtros." : "Aún no has registrado ninguna orden de producción."}
            actionLabel="Nueva Orden"
            actionHref="/ordenes/nuevo"
          />
        )}
      </div>
    </div>
  );
}
