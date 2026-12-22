import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  Download,
  FileText,
  ImageIcon,
  Layers,
  Plus,
  Shirt,
  Sparkles,
  User,
  XCircle,
  ChevronRight,
} from "lucide-react";
import ImageLightbox from "@/components/ImageLightbox";
import ReferenciaEditModal from "@/components/ReferenciaEditModal";
import ReferenciaAprobacionActions from "@/components/ReferenciaAprobacionActions";
import DeleteConfirmModal from "@/components/DeleteConfirmModal";
import {
  downloadUrl,
  estadoOrden,
  getInsumoUnidadLabel,
  nombreOrden,
  parseInsumos,
  parseTelas,
} from "@/lib/ordenes";
import { canDelete } from "@/lib/permissions";
import {
  esReferenciaAprobada,
  getEstadoAprobacionInfo,
} from "@/lib/referencias";

const fmtFecha = (d: Date) =>
  d.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export default async function ReferenciaDetalle({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user, empresa } = await requireAuth();
  const permiteEliminar = canDelete(user.rol);
  const { id } = await params;

  const [referencia, clientes] = await Promise.all([
    prisma.referencia.findUnique({
      where: { id, empresaId: empresa.id },
      include: {
        clientePropuesto: { select: { id: true, nombre: true } },
        ordenes: {
          include: { cliente: true, asignaciones: true },
          orderBy: { consecutivo: "desc" },
        },
      },
    }),
    prisma.cliente.findMany({
      where: { empresaId: empresa.id },
      select: { id: true, nombre: true },
      orderBy: { nombre: "asc" },
    }),
  ]);

  if (!referencia) notFound();

  const ordenes = referencia.ordenes.map((o) => ({ ...o, referencia }));
  const totalPrendas = ordenes.reduce((s, o) => s + o.cantidadTotal, 0);
  const activas = ordenes.filter((o) => o.estado !== "ENTREGADO").length;
  const entregadas = ordenes.length - activas;
  const telas = parseTelas(referencia.telasDetalles);
  const insumos = parseInsumos(referencia.insumosDetalles);

  const estadoInfo = getEstadoAprobacionInfo(referencia.estadoAprobacion);
  const estaAprobada = esReferenciaAprobada(referencia.estadoAprobacion);
  const volverHref =
    referencia.estadoAprobacion === "POR_APROBACION"
      ? "/referencias?tab=por-aprobacion"
      : referencia.estadoAprobacion === "NO_APROBADA"
      ? "/referencias?tab=no-aprobadas"
      : "/referencias";

  return (
    <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-500">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-2 sm:gap-3 min-w-0 flex-1">
          <Link
            href={volverHref}
            title="Volver a referencias"
            aria-label="Volver a referencias"
            className="mt-0.5 p-2 -ml-1.5 rounded-xl text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 inline-flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider truncate">
              Referencia
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <h1
                className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight truncate"
                title={referencia.codigo}
              >
                {referencia.codigo}
              </h1>
              <span
                className={`px-2.5 py-0.5 text-xs font-bold rounded-full shrink-0 ${estadoInfo.badge}`}
              >
                {estadoInfo.label}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 text-sm text-slate-500">
              {referencia.nombrePrenda && (
                <span className="truncate">{referencia.nombrePrenda}</span>
              )}
              {referencia.clientePropuesto && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  {referencia.clientePropuesto.nombre}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {estaAprobada && (
            <ReferenciaAprobacionActions
              referenciaId={referencia.id}
              codigo={referencia.codigo}
              estadoActual={referencia.estadoAprobacion}
              tieneOrdenes={ordenes.length > 0}
              variant="detail"
            />
          )}
          <ReferenciaEditModal
            referencia={referencia}
            variant="button"
            clientes={clientes}
          />
          {permiteEliminar && ordenes.length === 0 && (
            <DeleteConfirmModal
              action={async () => {
                "use server";
                const { deleteReferencia } = await import(
                  "@/app/actions/referenciaActions"
                );
                await deleteReferencia(referencia.id);
              }}
              title="¿Eliminar referencia?"
              description={`Estás a punto de eliminar la referencia ${referencia.codigo}.`}
              iconOnly={true}
            />
          )}
        </div>
      </div>

      {/* BANNER DE ESTADO CUANDO NO ESTÁ APROBADA */}
      {referencia.estadoAprobacion === "POR_APROBACION" && (
        <section className="rounded-2xl bg-amber-50 border border-amber-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-amber-950">
                Referencia pendiente de aprobación
              </h2>
              <p className="text-xs sm:text-sm text-amber-900/80 mt-0.5 leading-relaxed">
                Mientras esté en revisión no se pueden crear órdenes de producción. Registra
                la decisión del cliente aquí mismo.
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <ReferenciaAprobacionActions
              referenciaId={referencia.id}
              codigo={referencia.codigo}
              estadoActual={referencia.estadoAprobacion}
              tieneOrdenes={ordenes.length > 0}
              variant="detail"
            />
          </div>
        </section>
      )}

      {referencia.estadoAprobacion === "NO_APROBADA" && (
        <section className="rounded-2xl bg-rose-50/80 border border-rose-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
              <XCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <h2 className="text-sm sm:text-base font-black text-rose-950">
                Referencia no aprobada por el cliente
                {referencia.fechaDecision
                  ? ` · ${fmtFecha(referencia.fechaDecision)}`
                  : ""}
              </h2>
              <p className="text-xs sm:text-sm text-rose-900/85 leading-relaxed">
                {referencia.motivoRechazo
                  ? `Motivo: ${referencia.motivoRechazo}`
                  : "Se encuentra en el historial de no aprobadas sin motivo registrado."}
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <ReferenciaAprobacionActions
              referenciaId={referencia.id}
              codigo={referencia.codigo}
              estadoActual={referencia.estadoAprobacion}
              tieneOrdenes={ordenes.length > 0}
              variant="detail"
            />
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* IZQUIERDA: IMAGEN + TELAS + ARCHIVOS */}
        <div className="space-y-5">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="aspect-square bg-slate-50 flex items-center justify-center">
              {referencia.disenoArchivoUrl ? (
                <ImageLightbox
                  src={referencia.disenoArchivoUrl}
                  alt={referencia.codigo}
                  className="w-full h-full"
                />
              ) : (
                <div className="flex flex-col items-center text-slate-300">
                  <Shirt className="w-14 h-14 mb-2" />
                  <span className="text-sm font-medium">Sin imagen</span>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-600" />
                Telas y Consumo
              </h3>
              <span className="text-xs text-slate-400 font-medium">
                {telas.length} {telas.length === 1 ? "tela" : "telas"}
              </span>
            </div>

            {telas.length === 0 ? (
              <p className="text-xs text-slate-400 px-1 py-2">
                No hay telas registradas para esta referencia. Puedes agregarlas haciendo
                clic en &quot;Editar&quot;.
              </p>
            ) : (
              <div className="space-y-2">
                {telas.map((tela, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-sm"
                  >
                    <div className="min-w-0 pr-2">
                      <span className="text-[11px] font-bold uppercase text-slate-400 block">
                        {tela.nombre}
                      </span>
                      <p className="font-semibold text-slate-800 truncate">
                        {tela.tipo || "Sin tipo especificado"}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-black text-indigo-600 text-base">
                        {tela.promedio}
                      </span>
                      <span className="text-xs text-slate-400 font-medium ml-1">
                        mts/pda
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {insumos.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  Insumos
                </h3>
                <span className="text-xs text-slate-400 font-medium">
                  {insumos.length} {insumos.length === 1 ? "insumo" : "insumos"}
                </span>
              </div>
              <div className="space-y-2">
                {insumos.map((insumo, idx) => {
                  const unidadLabel = getInsumoUnidadLabel(insumo);
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-sm"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold uppercase text-slate-400">
                            {insumo.tipo === "UNIDAD"
                              ? "Por unidad"
                              : `Por medida (${unidadLabel})`}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              insumo.porColor !== false
                                ? "bg-indigo-50 text-indigo-600"
                                : "bg-slate-200/70 text-slate-600"
                            }`}
                          >
                            {insumo.porColor !== false ? "Al tono" : "Estándar"}
                          </span>
                        </div>
                        <p className="font-semibold text-slate-800 truncate">
                          {insumo.nombre}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-black text-blue-600 text-base">
                          {insumo.cantidad}
                        </span>
                        <span className="text-xs text-slate-400 font-medium ml-1">
                          {unidadLabel}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 space-y-2">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1 mb-1">
              Archivos
            </h3>
            <ArchivoFila
              icon={<ImageIcon className="w-5 h-5 text-blue-500" />}
              titulo="Imagen del diseño"
              url={referencia.disenoArchivoUrl}
              color="blue"
            />
            <ArchivoFila
              icon={<FileText className="w-5 h-5 text-indigo-500" />}
              titulo="Archivo Optitex"
              url={referencia.optitexArchivoUrl}
              color="indigo"
            />
          </div>
        </div>

        {/* DERECHA: ÓRDENES */}
        <div className="lg:col-span-2 space-y-5">
          {estaAprobada ? (
            <>
              <div className="grid grid-cols-3 gap-3">
                <Stat valor={ordenes.length} label="Órdenes" />
                <Stat valor={activas} label="Activas" />
                <Stat valor={totalPrendas} label="Prendas" />
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="p-4 sm:px-5 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-3">
                  <h2 className="font-semibold text-slate-900">
                    Órdenes de esta referencia{" "}
                    <span className="text-slate-400 font-medium">
                      ({ordenes.length})
                    </span>
                  </h2>
                  <Link
                    href={`/ordenes/nuevo?referenciaId=${referencia.id}`}
                    className="text-sm font-semibold text-blue-600 hover:bg-blue-50 px-3 py-1.5 rounded-lg flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" /> Nueva
                  </Link>
                </div>

                {ordenes.length === 0 ? (
                  <p className="p-10 text-center text-sm text-slate-500">
                    Aún no hay órdenes para esta referencia.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {ordenes.map((o) => {
                      const estado = estadoOrden(o.estado);
                      const buenas = o.asignaciones.reduce(
                        (s, a) => s + (a.cantidadBuena || 0),
                        0
                      );
                      return (
                        <li key={o.id}>
                          <Link
                            href={`/ordenes/${o.id}${
                              o.estado === "ENTREGADO" ? "/resumen" : ""
                            }`}
                            className="flex items-center gap-3 sm:gap-4 p-4 sm:px-5 hover:bg-slate-50 transition-colors group"
                          >
                            <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                              <span className="text-sm font-black text-slate-600">
                                #{o.consecutivo}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-black text-slate-900 group-hover:text-blue-600 truncate">
                                  {nombreOrden(o)}
                                </span>
                                <span
                                  className={`px-2 py-0.5 text-[11px] font-bold rounded-full shrink-0 ${estado.badge}`}
                                >
                                  {estado.label}
                                </span>
                              </div>
                              <p className="text-sm text-slate-500 truncate">
                                {o.cliente.nombre} · {fmtFecha(o.createdAt)}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-bold text-slate-900">
                                {o.cantidadTotal}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {o.estado === "CORTE"
                                  ? "uds"
                                  : `${buenas} recib.`}
                              </p>
                            </div>
                            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-blue-500 shrink-0" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              {entregadas > 0 && (
                <p className="text-xs text-slate-400 text-center">
                  {entregadas}{" "}
                  {entregadas === 1
                    ? "orden entregada"
                    : "órdenes entregadas"}{" "}
                  al cliente.
                </p>
              )}
            </>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 sm:p-10 text-center space-y-3">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${
                  referencia.estadoAprobacion === "POR_APROBACION"
                    ? "bg-amber-50 text-amber-600"
                    : "bg-rose-50 text-rose-600"
                }`}
              >
                {referencia.estadoAprobacion === "POR_APROBACION" ? (
                  <Clock className="w-6 h-6" />
                ) : (
                  <XCircle className="w-6 h-6" />
                )}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Órdenes bloqueadas hasta aprobación
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                {referencia.estadoAprobacion === "POR_APROBACION"
                  ? "Esta referencia aún está pendiente de visto bueno del cliente. Una vez la marques como Aprobada, se habilitará la creación de órdenes de producción."
                  : "Esta referencia se encuentra en el historial de no aprobadas. Si el cliente cambia de opinión o realizas ajustes, puedes volver a enviarla a aprobación o aprobarla."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ valor, label }: { valor: number; label: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3 sm:p-4">
      <p className="text-2xl sm:text-3xl font-black text-slate-900">
        {valor.toLocaleString("es-CO")}
      </p>
      <p className="text-[11px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider">
        {label}
      </p>
    </div>
  );
}

function ArchivoFila({
  icon,
  titulo,
  url,
  color,
}: {
  icon: React.ReactNode;
  titulo: string;
  url: string | null;
  color: "blue" | "indigo";
}) {
  const btn =
    color === "blue"
      ? "bg-blue-50 text-blue-700 hover:bg-blue-100"
      : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100";
  return (
    <div className="flex items-center gap-3 p-2 rounded-xl">
      <div className="w-10 h-10 rounded-lg bg-slate-50 flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-800">{titulo}</p>
        <p className="text-xs text-slate-400">
          {url ? "Disponible" : "No cargado"}
        </p>
      </div>
      {url ? (
        <a
          href={downloadUrl(url)}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg transition-colors ${btn}`}
        >
          <Download className="w-4 h-4" /> Descargar
        </a>
      ) : (
        <span className="text-xs text-slate-300 px-3">—</span>
      )}
    </div>
  );
}
