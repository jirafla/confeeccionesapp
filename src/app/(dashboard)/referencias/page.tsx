import { prisma } from "@/lib/prisma";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  History,
  Layers,
  Lock,
  Plus,
  Shirt,
  Sparkles,
  User,
} from "lucide-react";
import EmptyState from "@/components/EmptyState";
import SearchInput from "@/components/SearchInput";
import { requireAuth } from "@/lib/auth";
import ReferenciaEditModal from "@/components/ReferenciaEditModal";
import ReferenciaAprobacionActions from "@/components/ReferenciaAprobacionActions";
import DeleteConfirmModal from "@/components/DeleteConfirmModal";
import { downloadUrl, parseInsumos, parseTelas } from "@/lib/ordenes";
import { canDelete } from "@/lib/permissions";
import { PLAN_FREE_LIMITS, getPlanEfectivo } from "@/lib/planes";
import QuotaStripFree from "@/components/QuotaStripFree";
import type { EstadoAprobacionReferencia } from "@/lib/referencias";

type TabKey = "aprobadas" | "por-aprobacion" | "no-aprobadas";

const fmtFecha = (d: Date) =>
  d.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

function buildTabHref(tab: TabKey, q: string): string {
  const params = new URLSearchParams();
  if (tab !== "aprobadas") params.set("tab", tab);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/referencias?${qs}` : "/referencias";
}

export default async function Referencias({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tab?: string }>;
}) {
  const { user, empresa } = await requireAuth();
  const planInfo = getPlanEfectivo(empresa);
  const permiteEliminar = canDelete(user.rol);
  const query = await searchParams;
  const q = (query.q || "").trim();

  const tabActual: TabKey =
    query.tab === "por-aprobacion"
      ? "por-aprobacion"
      : query.tab === "no-aprobadas"
      ? "no-aprobadas"
      : "aprobadas";

  const estadoFiltro: EstadoAprobacionReferencia =
    tabActual === "por-aprobacion"
      ? "POR_APROBACION"
      : tabActual === "no-aprobadas"
      ? "NO_APROBADA"
      : "APROBADA";

  const [referencias, conteosRaw, clientes] = await Promise.all([
    prisma.referencia.findMany({
      where: {
        empresaId: empresa.id,
        estadoAprobacion: estadoFiltro,
        ...(q
          ? {
              OR: [
                { codigo: { contains: q, mode: "insensitive" } },
                { nombrePrenda: { contains: q, mode: "insensitive" } },
                {
                  clientePropuesto: {
                    nombre: { contains: q, mode: "insensitive" },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        _count: { select: { ordenes: true } },
        clientePropuesto: { select: { id: true, nombre: true } },
      },
      orderBy:
        tabActual === "no-aprobadas"
          ? [{ fechaDecision: "desc" }, { updatedAt: "desc" }]
          : [{ createdAt: "desc" }],
    }),
    prisma.referencia.groupBy({
      by: ["estadoAprobacion"],
      where: { empresaId: empresa.id },
      _count: { id: true },
    }),
    prisma.cliente.findMany({
      where: { empresaId: empresa.id },
      select: { id: true, nombre: true },
      orderBy: { nombre: "asc" },
    }),
  ]);

  const countMap = new Map<string, number>();
  let totalReferenciasEmpresa = 0;
  for (const row of conteosRaw) {
    countMap.set(row.estadoAprobacion, row._count.id);
    totalReferenciasEmpresa += row._count.id;
  }

  const countAprobadas = countMap.get("APROBADA") || 0;
  const countPorAprobacion = countMap.get("POR_APROBACION") || 0;
  const countNoAprobadas = countMap.get("NO_APROBADA") || 0;

  const nuevoHref =
    tabActual === "aprobadas"
      ? "/referencias/nuevo?estado=APROBADA"
      : "/referencias/nuevo?estado=POR_APROBACION";

  const subtitulo =
    tabActual === "por-aprobacion"
      ? `${referencias.length} ${
          referencias.length === 1 ? "muestra en revisión" : "muestras en revisión"
        } · pendientes de aprobación para crear órdenes`
      : tabActual === "no-aprobadas"
      ? `${referencias.length} ${
          referencias.length === 1 ? "referencia archivada" : "referencias archivadas"
        } en el historial de no aprobadas`
      : `${referencias.length} ${
          referencias.length === 1 ? "referencia aprobada" : "referencias aprobadas"
        } para producción`;

  return (
    <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-500">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight truncate">
            Referencias
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
            {subtitulo}
          </p>
        </div>
        <Link
          href={nuevoHref}
          title={
            tabActual === "por-aprobacion"
              ? "Nueva por aprobar"
              : "Nueva Referencia"
          }
          aria-label="Nueva Referencia"
          className="bg-blue-600 text-white p-2.5 sm:px-5 sm:py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all shadow-sm flex items-center justify-center shrink-0 gap-2"
        >
          <Plus className="w-5 h-5 sm:w-4 sm:h-4" />
          <span className="hidden sm:inline">
            {tabActual === "por-aprobacion"
              ? "Nueva por aprobar"
              : "Nueva Referencia"}
          </span>
        </Link>
      </div>

      {/* TABS LIMPIAS SIN ABREVIATURAS CORTADAS */}
      <div className="flex items-center gap-1 overflow-x-auto bg-slate-200/60 p-1 rounded-xl sm:inline-flex">
        <Link
          href={buildTabHref("aprobadas", q)}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
            tabActual === "aprobadas"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <CheckCircle2
            className={`w-4 h-4 shrink-0 ${
              tabActual === "aprobadas" ? "text-emerald-600" : "text-slate-400"
            }`}
          />
          <span>Aprobadas</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
              tabActual === "aprobadas"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-200/80 text-slate-600"
            }`}
          >
            {countAprobadas}
          </span>
        </Link>

        <Link
          href={buildTabHref("por-aprobacion", q)}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
            tabActual === "por-aprobacion"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Clock
            className={`w-4 h-4 shrink-0 ${
              tabActual === "por-aprobacion"
                ? "text-amber-600"
                : countPorAprobacion > 0
                ? "text-amber-500"
                : "text-slate-400"
            }`}
          />
          <span>Por aprobar</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
              countPorAprobacion > 0
                ? "bg-amber-100 text-amber-800"
                : tabActual === "por-aprobacion"
                ? "bg-amber-50 text-amber-700"
                : "bg-slate-200/80 text-slate-600"
            }`}
          >
            {countPorAprobacion}
          </span>
        </Link>

        <Link
          href={buildTabHref("no-aprobadas", q)}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
            tabActual === "no-aprobadas"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <History
            className={`w-4 h-4 shrink-0 ${
              tabActual === "no-aprobadas" ? "text-rose-600" : "text-slate-400"
            }`}
          />
          <span>No aprobadas</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
              tabActual === "no-aprobadas"
                ? "bg-rose-50 text-rose-700"
                : "bg-slate-200/80 text-slate-600"
            }`}
          >
            {countNoAprobadas}
          </span>
        </Link>
      </div>

      <div className="bg-white p-2.5 rounded-2xl shadow-sm border border-slate-200/70">
        <SearchInput placeholder="Buscar por código, prenda o cliente..." />
      </div>

      {planInfo.planEfectivo === "FREE" && (
        <QuotaStripFree
          label="Referencias en total"
          usado={totalReferenciasEmpresa}
          limite={PLAN_FREE_LIMITS.referencias}
        />
      )}

      {/* VISTA 1: APROBADAS (Catálogo en cuadrícula) */}
      {tabActual === "aprobadas" && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {referencias.map((ref) => (
            <div
              key={ref.id}
              className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden hover:shadow-md hover:border-blue-200 transition-all flex flex-col group"
            >
              <Link href={`/referencias/${ref.id}`} className="block">
                <div className="aspect-square bg-slate-50 relative flex items-center justify-center overflow-hidden">
                  {ref.disenoArchivoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ref.disenoArchivoUrl}
                      alt={ref.codigo}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="text-slate-300 flex flex-col items-center">
                      <Shirt className="w-10 h-10 mb-1" />
                      <span className="text-xs font-medium">Sin imagen</span>
                    </div>
                  )}
                  <span className="absolute top-2 left-2 bg-white/90 backdrop-blur px-2 py-0.5 rounded-full text-[11px] font-bold text-slate-700 shadow-sm">
                    {ref._count.ordenes}{" "}
                    {ref._count.ordenes === 1 ? "orden" : "órdenes"}
                  </span>
                </div>
                <div className="px-3 sm:px-4 pt-3">
                  <h2 className="text-base sm:text-lg font-black text-slate-900 truncate group-hover:text-blue-600 transition-colors">
                    {ref.codigo}
                  </h2>
                  {ref.nombrePrenda && (
                    <p className="text-xs text-slate-500 font-medium line-clamp-2 leading-snug mt-0.5">
                      {ref.nombrePrenda}
                    </p>
                  )}
                  {ref.clientePropuesto && (
                    <p className="text-[11px] text-slate-400 font-medium truncate mt-1">
                      Cliente: {ref.clientePropuesto.nombre}
                    </p>
                  )}
                </div>
              </Link>

              <div className="mt-auto flex items-center justify-between gap-1 px-2 sm:px-3 py-2">
                {ref.optitexArchivoUrl ? (
                  <a
                    href={downloadUrl(ref.optitexArchivoUrl)}
                    className="flex items-center gap-1 text-indigo-600 hover:text-indigo-700 text-xs font-semibold hover:bg-indigo-50 px-2 py-1.5 rounded-lg transition-colors"
                    title="Descargar Optitex"
                  >
                    <Download className="w-3.5 h-3.5" /> Optitex
                  </a>
                ) : (
                  <span className="flex items-center gap-1 text-xs text-slate-300 px-2">
                    <FileText className="w-3.5 h-3.5" /> —
                  </span>
                )}

                <div className="flex items-center">
                  <ReferenciaEditModal referencia={ref} clientes={clientes} />
                  {permiteEliminar && ref._count.ordenes === 0 && (
                    <DeleteConfirmModal
                      action={async () => {
                        "use server";
                        const { deleteReferencia } = await import(
                          "@/app/actions/referenciaActions"
                        );
                        await deleteReferencia(ref.id);
                      }}
                      title="¿Eliminar referencia?"
                      description={`Estás a punto de eliminar la referencia ${ref.codigo}.`}
                      buttonText="Eliminar"
                      iconOnly={true}
                    />
                  )}
                </div>
              </div>
            </div>
          ))}

          {referencias.length === 0 && (
            <div className="col-span-full">
              <EmptyState
                icon="referencias"
                title="Sin referencias aprobadas"
                description={
                  q
                    ? "No encontramos referencias aprobadas con esa búsqueda."
                    : "Aún no tienes referencias aprobadas para producir."
                }
                actionLabel="Crear Referencia"
                actionHref="/referencias/nuevo?estado=APROBADA"
              />
            </div>
          )}
        </div>
      )}

      {/* VISTA 2: POR APROBACIÓN (Mesa de revisión — fichas editoriales) */}
      {tabActual === "por-aprobacion" && (
        <>
          {referencias.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {referencias.map((ref) => {
                const telas = parseTelas(ref.telasDetalles);
                const insumos = parseInsumos(ref.insumosDetalles);
                return (
                  <article
                    key={ref.id}
                    className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md hover:border-amber-300 transition-all overflow-hidden flex flex-col"
                  >
                    {/* Barra superior de ficha */}
                    <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-100 bg-amber-50/45">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 truncate">
                          Esperando aprobación
                        </span>
                        <span className="text-[11px] text-slate-400 font-medium shrink-0">
                          · {fmtFecha(ref.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center shrink-0">
                        <ReferenciaEditModal referencia={ref} clientes={clientes} />
                        {permiteEliminar && ref._count.ordenes === 0 && (
                          <DeleteConfirmModal
                            action={async () => {
                              "use server";
                              const { deleteReferencia } = await import(
                                "@/app/actions/referenciaActions"
                              );
                              await deleteReferencia(ref.id);
                            }}
                            title="¿Eliminar referencia?"
                            description={`Estás a punto de eliminar la referencia ${ref.codigo}.`}
                            buttonText="Eliminar"
                            iconOnly={true}
                          />
                        )}
                      </div>
                    </div>

                    {/* Cuerpo de ficha */}
                    <div className="p-4 flex gap-3.5 sm:gap-4 flex-1">
                      <Link
                        href={`/referencias/${ref.id}`}
                        className="w-24 h-28 sm:w-28 sm:h-32 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center shrink-0 group"
                      >
                        {ref.disenoArchivoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={ref.disenoArchivoUrl}
                            alt={ref.codigo}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <Shirt className="w-8 h-8 text-slate-300" />
                        )}
                      </Link>

                      <div className="flex-1 min-w-0 flex flex-col gap-2">
                        <Link href={`/referencias/${ref.id}`} className="group min-w-0">
                          <h2 className="text-lg font-black text-slate-900 group-hover:text-blue-600 transition-colors truncate leading-tight">
                            {ref.codigo}
                          </h2>
                          {ref.nombrePrenda && (
                            <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 leading-snug mt-0.5">
                              {ref.nombrePrenda}
                            </p>
                          )}
                        </Link>

                        {ref.clientePropuesto && (
                          <span className="self-start inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold max-w-full">
                            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">
                              {ref.clientePropuesto.nombre}
                            </span>
                          </span>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5 mt-auto">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80 text-slate-600 text-[11px] font-semibold">
                            <Layers className="w-3 h-3 text-indigo-500" />
                            {telas.length} {telas.length === 1 ? "tela" : "telas"}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80 text-slate-600 text-[11px] font-semibold">
                            <Sparkles className="w-3 h-3 text-blue-500" />
                            {insumos.length}{" "}
                            {insumos.length === 1 ? "insumo" : "insumos"}
                          </span>
                          {ref.optitexArchivoUrl && (
                            <a
                              href={downloadUrl(ref.optitexArchivoUrl)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold transition-colors"
                              title="Descargar archivo Optitex"
                            >
                              <Download className="w-3 h-3" />
                              Optitex
                            </a>
                          )}
                        </div>

                        <p className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>Sin órdenes hasta aprobar</span>
                        </p>
                      </div>
                    </div>

                    {/* Pie de decisión 50/50 */}
                    <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-100">
                      <ReferenciaAprobacionActions
                        referenciaId={ref.id}
                        codigo={ref.codigo}
                        estadoActual={ref.estadoAprobacion}
                        tieneOrdenes={ref._count.ordenes > 0}
                        variant="review-card"
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon="lotes"
              tone="amber"
              title="Sin referencias por aprobación"
              description={
                q
                  ? "No encontramos muestras pendientes con esa búsqueda."
                  : "Cuando registres una muestra para mostrarle al cliente aparecerá aquí."
              }
              actionLabel="Nueva por aprobar"
              actionHref="/referencias/nuevo?estado=POR_APROBACION"
            />
          )}
        </>
      )}

      {/* VISTA 3: HISTORIAL DE NO APROBADAS (Lista archivada unificada) */}
      {tabActual === "no-aprobadas" && (
        <>
          {referencias.length > 0 ? (
            <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-4 sm:px-5 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-rose-500" />
                  Historial de referencias no aprobadas
                </span>
                <span className="text-xs font-bold text-slate-500">
                  {referencias.length}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {referencias.map((ref) => (
                  <article
                    key={ref.id}
                    className="p-4 sm:px-5 hover:bg-slate-50/60 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3.5"
                  >
                    <Link
                      href={`/referencias/${ref.id}`}
                      className="flex items-start gap-3.5 min-w-0 flex-1 group"
                    >
                      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-slate-100 border border-slate-200/60 overflow-hidden flex items-center justify-center shrink-0">
                        {ref.disenoArchivoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={ref.disenoArchivoUrl}
                            alt={ref.codigo}
                            className="w-full h-full object-cover opacity-75 grayscale-[35%]"
                          />
                        ) : (
                          <Shirt className="w-6 h-6 text-slate-300" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm sm:text-base font-black text-slate-800 group-hover:text-blue-600 transition-colors truncate">
                            {ref.codigo}
                          </h2>
                          {ref.nombrePrenda && (
                            <span className="text-xs sm:text-sm text-slate-500 truncate">
                              {ref.nombrePrenda}
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 ring-1 ring-rose-200/70 shrink-0">
                            No aprobada
                          </span>
                        </div>

                        <p className="text-xs text-slate-400 font-medium">
                          Descartada el {fmtFecha(ref.fechaDecision || ref.updatedAt)}
                          {ref.clientePropuesto
                            ? ` · ${ref.clientePropuesto.nombre}`
                            : ""}
                        </p>

                        {ref.motivoRechazo ? (
                          <p className="border-l-2 border-rose-300 pl-2.5 text-xs text-slate-600 leading-snug mt-1">
                            {ref.motivoRechazo}
                          </p>
                        ) : (
                          <p className="text-xs text-slate-400 italic">
                            Sin motivo registrado
                          </p>
                        )}
                      </div>
                    </Link>

                    <div className="flex items-center justify-between md:justify-end gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 shrink-0">
                      <ReferenciaAprobacionActions
                        referenciaId={ref.id}
                        codigo={ref.codigo}
                        estadoActual={ref.estadoAprobacion}
                        tieneOrdenes={ref._count.ordenes > 0}
                        variant="history-row"
                      />

                      <div className="flex items-center pl-1 border-l border-slate-200/70">
                        <ReferenciaEditModal referencia={ref} clientes={clientes} />
                        {permiteEliminar && ref._count.ordenes === 0 && (
                          <DeleteConfirmModal
                            action={async () => {
                              "use server";
                              const { deleteReferencia } = await import(
                                "@/app/actions/referenciaActions"
                              );
                              await deleteReferencia(ref.id);
                            }}
                            title="¿Eliminar referencia?"
                            description={`Estás a punto de eliminar la referencia ${ref.codigo}.`}
                            buttonText="Eliminar"
                            iconOnly={true}
                          />
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : (
            <EmptyState
              icon="historial"
              tone="slate"
              title="Historial vacío"
              description={
                q
                  ? "No encontramos referencias no aprobadas con esa búsqueda."
                  : "Las referencias que el cliente decida no aprobar quedarán guardadas aquí."
              }
            />
          )}
        </>
      )}
    </div>
  );
}
