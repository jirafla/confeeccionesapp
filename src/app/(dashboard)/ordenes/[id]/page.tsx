import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import Link from "next/link";
import {
  ArrowLeft,
  Factory,
  CheckCircle2,
  PlayCircle,
  Scissors,
  PackageCheck,
  Calendar,
  Shirt,
  User,
  MessageCircle,
} from "lucide-react";
import ConciliarLoteModal from "./ConciliarLoteModal";
import OrdenTracking from "./OrdenTracking";
import ImageLightbox from "@/components/ImageLightbox";
import AsignarTallerModal from "./AsignarTallerModal";
import AvanzarAConfeccionForm from "./AvanzarAConfeccionForm";
import EntregarClienteModal from "./EntregarClienteModal";
import EditarOrdenModal from "./EditarOrdenModal";
import EditarLoteModal from "./EditarLoteModal";
import DeleteConfirmModal from "@/components/DeleteConfirmModal";
import PagosLoteModal from "@/components/PagosLoteModal";
import CobrosClienteModal from "@/components/CobrosClienteModal";
import MobileAccordion from "@/components/MobileAccordion";
import CalculadoraCostos from "./CalculadoraCostos";
import DescargarOrdenPdfButton from "./DescargarOrdenPdfButton";
import DescargarRemisionLotePdfButton from "./DescargarRemisionLotePdfButton";
import {
  nombreOrden,
  estadoOrden,
  parseVariantes,
  parseTelas,
  parseInsumos,
  parseInsumosColores,
  calcularDesgloseInsumos,
  calcularVariantesDisponiblesOrden,
} from "@/lib/ordenes";
import { canViewCosts, canDelete } from "@/lib/permissions";
import { getPlanEfectivo } from "@/lib/planes";
import { calcularCobroOrden } from "@/lib/finanzas";
import {
  TallerConCarga,
  calcularPagoLote,
  construirMensajeWhatsAppLote,
  getContactoLinks,
  getEstadoFechaLote,
} from "@/lib/talleres";

const fmtFecha = (d: Date) =>
  d.toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
const fmtDinero = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

export default async function OrdenDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user, empresa } = await requireAuth();
  const planInfo = getPlanEfectivo(empresa);
  const esPlanPremium = planInfo.planEfectivo === "PREMIUM";
  const mostrarPrecios = canViewCosts(user.rol);
  const permiteEliminar = canDelete(user.rol);
  const { id } = await params;

  const orden = await prisma.ordenProduccion.findUnique({
    where: { id, empresaId: empresa.id },
    include: {
      cliente: true,
      referencia: true,
      entregas: { orderBy: { fecha: "desc" } },
      cobros: { orderBy: { fecha: "desc" } },
      asignaciones: {
        include: {
          taller: true,
          abonos: { orderBy: { fecha: "desc" } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!orden) {
    return <div className="p-8 text-center text-slate-500">Orden no encontrada.</div>;
  }

  const [talleres, lotesActivosEmpresa, clientes, ordenConCostosPrevios] = await Promise.all([
    prisma.taller.findMany({
      where: { empresaId: empresa.id },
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
    orden.estado === "CORTE" && orden.asignaciones.length === 0
      ? prisma.cliente.findMany({
          where: { empresaId: empresa.id },
          select: { id: true, nombre: true },
          orderBy: { nombre: "asc" },
        })
      : Promise.resolve([]),
    mostrarPrecios && !orden.costosMateriales && orden.estado === "ENTREGADO"
      ? prisma.ordenProduccion.findFirst({
          where: {
            empresaId: empresa.id,
            referenciaId: orden.referenciaId,
            id: { not: orden.id },
            costosMateriales: { not: null },
          },
          orderBy: { updatedAt: "desc" },
          select: { consecutivo: true, costosMateriales: true },
        })
      : Promise.resolve(null),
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

  const nombre = nombreOrden(orden);
  const estado = estadoOrden(orden.estado);
  const variantes = parseVariantes(orden.coloresDetalles);
  const telas = parseTelas(orden.referencia.telasDetalles);
  const insumos = parseInsumos(orden.referencia.insumosDetalles);
  const insumosOverrides = parseInsumosColores(orden.insumosColores);
  const desgloseInsumos = calcularDesgloseInsumos(
    insumos,
    variantes,
    orden.cantidadTotal,
    insumosOverrides
  );
  const variantesDisponiblesOrden = calcularVariantesDisponiblesOrden(
    variantes,
    orden.asignaciones
  );

  const asignadas = orden.asignaciones
    .filter((a) => !a.esReproceso)
    .reduce((sum, a) => sum + a.cantidadAsignada, 0);
  const buenas = orden.asignaciones.reduce((sum, a) => sum + (a.cantidadBuena || 0), 0);
  const reprocesos = orden.asignaciones.reduce((sum, a) => sum + (a.reprocesos || 0), 0);
  const mermasTotales = orden.asignaciones.reduce((sum, a) => sum + (a.mermas || 0), 0);
  const entregadasAlCliente = orden.entregas.reduce((sum, e) => sum + e.cantidad, 0);
  const disponiblesParaEntregar = Math.max(0, buenas - entregadasAlCliente);

  const lotesPendientes = orden.asignaciones.filter(
    (a) => a.estadoLote !== "ENTREGADO"
  ).length;
  const pendientesPorAsignar = Math.max(0, orden.cantidadTotal - asignadas);
  const pctAsignado =
    orden.cantidadTotal > 0 ? Math.round((asignadas / orden.cantidadTotal) * 100) : 0;
  const pctRecibido =
    orden.cantidadTotal > 0 ? Math.round((buenas / orden.cantidadTotal) * 100) : 0;
  const pctEntregado =
    orden.cantidadTotal > 0
      ? Math.round((entregadasAlCliente / orden.cantidadTotal) * 100)
      : 0;

  const costoCorte = (orden.precioCorte ?? 0) * orden.cantidadTotal;
  const costoConfeccion = orden.asignaciones.reduce(
    (sum, a) => sum + calcularPagoLote(a).totalNeto,
    0
  );
  const cobroOrden = mostrarPrecios
    ? calcularCobroOrden({
        estado: orden.estado,
        cantidadTotal: orden.cantidadTotal,
        cantidadBuenas: buenas,
        precioVentaUnitario: orden.precioVentaUnitario,
        costosMateriales: orden.costosMateriales,
        cobros: orden.cobros,
      })
    : null;
  const cobrosOrdenSerializados = mostrarPrecios
    ? orden.cobros.map((c) => ({
        id: c.id,
        monto: c.monto,
        fecha: c.fecha.toISOString(),
        metodo: c.metodo,
        nota: c.nota,
      }))
    : [];

  return (
    <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-500">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-2 sm:gap-3 min-w-0 flex-1">
          <Link
            href="/ordenes"
            title="Volver a órdenes"
            aria-label="Volver a órdenes"
            className="mt-0.5 p-1.5 -ml-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 inline-flex items-center justify-center sm:justify-start gap-1 min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 sm:px-2"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline text-sm font-medium">Volver</span>
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Orden de producción
            </p>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-0.5">
              <h1
                className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight break-words"
                title={nombre}
              >
                {nombre}
              </h1>
              <span
                className={`px-2.5 py-1 text-xs font-bold rounded-full shrink-0 ${estado.badge}`}
              >
                {estado.label}
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              {orden.cliente.nombre} · {orden.cantidadTotal} prendas
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:shrink-0 sm:justify-end">
          {orden.estado === "CORTE" && orden.asignaciones.length === 0 && (
            <EditarOrdenModal
              ordenId={orden.id}
              ordenNombre={nombre}
              clienteIdActual={orden.clienteId}
              clientes={clientes}
              variantesIniciales={variantes}
              insumosReferencia={insumos}
              insumosColoresIniciales={insumosOverrides}
            />
          )}
          {mostrarPrecios && esPlanPremium && cobroOrden && (
            <CobrosClienteModal
              ordenId={orden.id}
              ordenNombre={nombre}
              clienteNombre={orden.cliente.nombre}
              unidadesFacturables={cobroOrden.unidadesFacturables}
              precioUnitario={cobroOrden.precioUnitario}
              valorVentaTotal={cobroOrden.valorVentaTotal}
              totalCobrado={cobroOrden.totalCobrado}
              saldoPorCobrar={cobroOrden.saldoPorCobrar}
              estadoCobro={cobroOrden.estadoCobro}
              cobros={cobrosOrdenSerializados}
              permiteEliminar={permiteEliminar}
              compactTrigger
            />
          )}
          <DescargarOrdenPdfButton
            nombreOrden={nombre}
            empresaNombre={empresa.nombre}
            clienteNombre={orden.cliente.nombre}
            referenciaCodigo={orden.referencia.codigo}
            referenciaNombre={orden.referencia.nombrePrenda}
            disenoArchivoUrl={orden.referencia.disenoArchivoUrl}
            estadoLabel={estado.label}
            fechaCreacion={fmtFecha(orden.createdAt)}
            cantidadTotal={orden.cantidadTotal}
            variantes={variantes}
            telas={telas}
            desgloseInsumos={desgloseInsumos}
            observacionesCorte={orden.observacionesCorte}
            variant="outline"
          />
          {permiteEliminar && orden.asignaciones.length === 0 && (
            <DeleteConfirmModal
              action={async () => {
                "use server";
                const { deleteOrden } = await import("@/app/actions/ordenesActions");
                await deleteOrden(orden.id);
              }}
              title={`¿Eliminar orden ${nombre}?`}
              description="Esta acción no se puede deshacer."
              buttonText="Eliminar"
              iconOnly={true}
            />
          )}
        </div>
      </div>

      <OrdenTracking estadoActual={orden.estado} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* COLUMNA IZQUIERDA: INFO */}
        <div className="lg:col-span-1 space-y-5 sm:space-y-6">
          <MobileAccordion title="Información de la Referencia">
            <div className="aspect-[4/3] bg-slate-50 relative flex items-center justify-center border-b border-slate-100 overflow-hidden">
              {orden.referencia.disenoArchivoUrl ? (
                <ImageLightbox
                  src={orden.referencia.disenoArchivoUrl}
                  alt="Diseño"
                  className="w-full h-full"
                />
              ) : (
                <div className="flex flex-col items-center text-slate-300">
                  <Shirt className="w-10 h-10 mb-1" />
                  <span className="text-xs font-medium">Sin imagen</span>
                </div>
              )}
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Referencia
                  </p>
                  <Link
                    href={`/referencias/${orden.referencia.id}`}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    {orden.referencia.codigo}
                  </Link>
                  {orden.referencia.nombrePrenda && (
                    <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                      {orden.referencia.nombrePrenda}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Creada
                  </p>
                  <p className="font-semibold text-slate-900 text-sm">
                    {fmtFecha(orden.createdAt)}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Cliente
                  </p>
                  <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <User className="w-4 h-4 text-slate-400" />
                    {orden.cliente.nombre}
                  </p>
                </div>
              </div>

              {orden.estado !== "CORTE" && variantes.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Variantes
                  </p>
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                    {variantes.map((v, i) => (
                      <li
                        key={i}
                        className="flex items-center justify-between px-3 py-2 text-sm"
                      >
                        <span className="text-slate-700">{v.detalle}</span>
                        {v.cantidad !== null && (
                          <span className="font-bold text-slate-900">{v.cantidad}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {((mostrarPrecios && orden.precioCorte !== null) ||
                orden.observacionesCorte) && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Detalles de Corte
                  </p>
                  {mostrarPrecios && orden.precioCorte !== null && (
                    <p className="text-sm flex justify-between mb-1.5">
                      <span className="text-slate-500">Precio de corte:</span>{" "}
                      <span className="font-bold text-slate-900">
                        {fmtDinero(orden.precioCorte)}
                      </span>
                    </p>
                  )}
                  {orden.observacionesCorte && (
                    <div>
                      <span className="text-slate-500 text-sm">Observaciones:</span>
                      <p className="text-sm font-medium text-slate-700 mt-0.5 whitespace-pre-wrap leading-relaxed">
                        {orden.observacionesCorte}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {telas.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Telas / Materiales
                  </p>
                  <ul className="space-y-2">
                    {telas.map((tela, i) => (
                      <li
                        key={i}
                        className="text-sm bg-slate-50 border border-slate-100 p-2.5 rounded-xl"
                      >
                        <div className="flex justify-between items-center font-semibold text-slate-900">
                          <span>
                            {tela.nombre}{" "}
                            {tela.tipo ? (
                              <span className="text-slate-500 font-normal">
                                ({tela.tipo})
                              </span>
                            ) : (
                              ""
                            )}
                          </span>
                          <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded text-xs">
                            {tela.promedio} m
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {orden.estado !== "CORTE" && desgloseInsumos.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Insumos para esta Orden
                  </p>
                  <ul className="space-y-2">
                    {desgloseInsumos.map((ins) => (
                      <li
                        key={ins.insumoIdx}
                        className="text-sm bg-slate-50 border border-slate-100 p-2.5 rounded-xl space-y-1.5"
                      >
                        <div className="flex justify-between items-center font-semibold text-slate-900">
                          <div>
                            <span className="block">{ins.nombre}</span>
                            <span className="text-[10px] text-slate-400 font-bold uppercase block -mt-0.5">
                              {ins.consumoUnitario} {ins.unidadLabel} / prenda
                            </span>
                          </div>
                          <span className="text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded text-xs font-bold shrink-0">
                            Total: {ins.totalCantidad} {ins.unidadLabel}
                          </span>
                        </div>
                        {ins.porColor && ins.agrupadoPorColor.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-200/60">
                            {ins.agrupadoPorColor.map((ag, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 text-[11px] font-bold bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded-md"
                              >
                                <span className="text-indigo-600">
                                  {ag.cantidad} {ins.unidadLabel}
                                </span>
                                <span>{ag.color}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </MobileAccordion>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
            <h3 className="font-bold text-slate-900 mb-4">Progreso</h3>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm font-semibold mb-1.5">
                  <span className="text-slate-600">Asignado a talleres</span>
                  <span
                    className={
                      pendientesPorAsignar === 0 ? "text-emerald-600" : "text-blue-600"
                    }
                  >
                    {asignadas} / {orden.cantidadTotal}
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-2 rounded-full ${
                      pendientesPorAsignar === 0 ? "bg-emerald-500" : "bg-blue-500"
                    }`}
                    style={{ width: `${Math.min(pctAsignado, 100)}%` }}
                  />
                </div>
                {pendientesPorAsignar > 0 && orden.estado !== "CORTE" && (
                  <p className="text-xs text-amber-600 font-medium mt-1.5">
                    Faltan {pendientesPorAsignar} prendas por asignar.
                  </p>
                )}
              </div>

              <div>
                <div className="flex justify-between text-sm font-semibold mb-1.5">
                  <span className="text-slate-600">Recibido de talleres</span>
                  <span
                    className={
                      buenas === orden.cantidadTotal
                        ? "text-emerald-600"
                        : "text-indigo-600"
                    }
                  >
                    {buenas} / {orden.cantidadTotal}
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-indigo-500 h-2 rounded-full"
                    style={{ width: `${Math.min(pctRecibido, 100)}%` }}
                  />
                </div>
                {reprocesos > 0 && (
                  <p className="text-xs text-amber-600 font-medium mt-1.5">
                    {reprocesos} prendas en reproceso.
                  </p>
                )}
                {mermasTotales > 0 && (
                  <p className="text-xs text-rose-600 font-medium mt-1">
                    {mermasTotales} prendas en merma / faltante.
                  </p>
                )}
              </div>

              {entregadasAlCliente > 0 && (
                <div>
                  <div className="flex justify-between text-sm font-semibold mb-1.5">
                    <span className="text-slate-600">Entregado al cliente</span>
                    <span className="text-emerald-600">
                      {entregadasAlCliente} / {orden.cantidadTotal}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-emerald-500 h-2 rounded-full"
                      style={{ width: `${Math.min(pctEntregado, 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* COLUMNA DERECHA: ETAPA ACTUAL */}
        <div className="lg:col-span-2 space-y-5 sm:space-y-6">
          {orden.estado === "CORTE" && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-8">
              <div className="flex items-start gap-4 mb-6">
                <div className="w-12 h-12 bg-orange-50 rounded-2xl flex items-center justify-center shrink-0">
                  <Scissors className="w-6 h-6 text-orange-500" />
                </div>
                <div>
                  <h3 className="font-bold text-lg sm:text-xl text-slate-900">
                    Etapa de Corte
                  </h3>
                  <p className="text-sm text-slate-500">
                    Prendas a cortar por variante. Cuando la tela esté cortada, envía la orden
                    a confección.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
                {variantes.map((v, i) => (
                  <div
                    key={i}
                    className="bg-slate-50 border border-slate-100 rounded-xl p-4"
                  >
                    <p className="text-2xl sm:text-3xl font-black text-slate-900">
                      {v.cantidad ?? "—"}
                    </p>
                    <p
                      className="text-sm font-medium text-slate-600 truncate"
                      title={v.detalle}
                    >
                      {v.detalle}
                    </p>
                  </div>
                ))}
                <div className="bg-blue-600 rounded-xl p-4 text-white">
                  <p className="text-2xl sm:text-3xl font-black">{orden.cantidadTotal}</p>
                  <p className="text-sm font-medium text-blue-100">Total</p>
                </div>
              </div>

              {desgloseInsumos.length > 0 && (
                <div className="mb-6 p-4 rounded-xl bg-indigo-50/50 border border-indigo-100 space-y-2.5">
                  <p className="text-xs font-bold text-indigo-900 uppercase tracking-wider">
                    Insumos a alistar por color
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {desgloseInsumos.map((ins) => (
                      <div
                        key={ins.insumoIdx}
                        className="bg-white p-3 rounded-lg border border-indigo-100/80"
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-bold text-sm text-slate-900">
                            {ins.nombre}
                          </span>
                          <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                            {ins.totalCantidad} {ins.unidadLabel}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {ins.agrupadoPorColor.map((ag, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700 px-2 py-0.5 rounded"
                            >
                              <strong className="text-indigo-600">
                                {ag.cantidad} {ins.unidadLabel}
                              </strong>{" "}
                              {ag.color}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <AvanzarAConfeccionForm
                ordenId={orden.id}
                cantidadTotal={orden.cantidadTotal}
                variantes={variantes}
                mostrarPrecios={mostrarPrecios}
              />
            </div>
          )}

          {orden.estado === "ENTREGADO" && (
            <div className="space-y-6">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex items-start gap-4">
                <div className="w-12 h-12 bg-emerald-100 rounded-2xl flex items-center justify-center shrink-0">
                  <PackageCheck className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <h3 className="font-bold text-emerald-900">Entregada al cliente</h3>
                  <p className="text-sm text-emerald-700">
                    {entregadasAlCliente > 0 ? entregadasAlCliente : buenas} prendas entregadas
                    a {orden.cliente.nombre}
                    {orden.fechaEntregado && <> el {fmtFecha(orden.fechaEntregado)}</>}.
                  </p>
                  {lotesPendientes > 0 && (
                    <p className="text-xs font-bold text-amber-700 mt-1">
                      Entrega Parcial: Aún hay {lotesPendientes} lote(s) en talleres.
                    </p>
                  )}
                </div>
              </div>

              {mostrarPrecios && (
                <CalculadoraCostos
                  ordenId={orden.id}
                  telas={telas}
                  insumos={insumos}
                  costoCorte={costoCorte}
                  costoConfeccion={costoConfeccion}
                  cantidadBuenas={buenas}
                  costosGuardados={orden.costosMateriales}
                  costosSugeridos={ordenConCostosPrevios?.costosMateriales ?? null}
                  origenSugeridos={
                    ordenConCostosPrevios
                      ? `${orden.referencia.codigo}-${ordenConCostosPrevios.consecutivo}`
                      : null
                  }
                />
              )}
            </div>
          )}

          {orden.estado === "CONFECCION" && orden.asignaciones.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
              <div>
                <h3 className="font-bold text-slate-900">Despachos al Cliente</h3>
                <p className="text-sm text-slate-500">
                  {disponiblesParaEntregar > 0
                    ? `Tienes ${disponiblesParaEntregar} prenda(s) recibidas listas para despachar a ${orden.cliente.nombre}.`
                    : entregadasAlCliente > 0
                    ? `Ya despachaste ${entregadasAlCliente} prendas. ${
                        lotesPendientes > 0
                          ? `Quedan ${lotesPendientes} lote(s) en talleres.`
                          : "Puedes cerrar la orden cuando estés listo."
                      }`
                    : lotesPendientes > 0
                    ? `${lotesPendientes} lote(s) aún en talleres.`
                    : "Recibe lotes de talleres para registrar entregas."}
                </p>
              </div>
              <EntregarClienteModal
                ordenId={orden.id}
                nombre={nombre}
                cliente={orden.cliente.nombre}
                buenas={buenas}
                reprocesos={reprocesos}
                mermas={mermasTotales}
                cantidadTotal={orden.cantidadTotal}
                entregadasAlCliente={entregadasAlCliente}
                disponiblesParaEntregar={disponiblesParaEntregar}
                lotesPendientes={lotesPendientes}
                sinAsignar={pendientesPorAsignar}
              />
            </div>
          )}

          {orden.entregas.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-4 sm:px-5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <h2 className="font-semibold text-slate-900 flex items-center gap-2 text-sm sm:text-base">
                  <PackageCheck className="w-4 h-4 text-emerald-600" />
                  Entregas registradas al cliente ({entregadasAlCliente} uds)
                </h2>
              </div>
              <ul className="divide-y divide-slate-100">
                {orden.entregas.map((ent) => (
                  <li
                    key={ent.id}
                    className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">
                        {ent.cantidad} prendas entregadas
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {fmtFecha(ent.fecha)}
                        {ent.nota ? ` · ${ent.nota}` : ""}
                      </p>
                    </div>
                    {permiteEliminar && orden.estado !== "ENTREGADO" && (
                      <DeleteConfirmModal
                        action={async () => {
                          "use server";
                          const { eliminarEntregaCliente } = await import(
                            "@/app/actions/ordenesActions"
                          );
                          const res = await eliminarEntregaCliente(ent.id);
                          if (res?.error) throw new Error(res.error);
                        }}
                        title="¿Eliminar entrega registrada?"
                        description={`Se quitará el despacho de ${ent.cantidad} prendas del historial.`}
                        iconOnly={true}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(orden.estado === "CONFECCION" || orden.estado === "ENTREGADO") && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-4 sm:px-5 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-3">
                <h2 className="font-semibold text-slate-900 flex items-center gap-2">
                  <Factory className="w-5 h-5 text-slate-400" />
                  Lotes en talleres{" "}
                  <span className="text-slate-400 font-medium">
                    ({orden.asignaciones.length})
                  </span>
                </h2>
                {orden.estado === "CONFECCION" &&
                  pendientesPorAsignar > 0 &&
                  orden.asignaciones.length > 0 && (
                    <AsignarTallerModal
                      ordenId={orden.id}
                      talleres={talleresConCarga}
                      pendientes={pendientesPorAsignar}
                      mostrarPrecios={mostrarPrecios}
                      insumos={insumos}
                      variantesOrden={variantes}
                      variantesDisponibles={variantesDisponiblesOrden}
                      insumosOverrides={insumosOverrides}
                    />
                  )}
              </div>

              {orden.asignaciones.length === 0 ? (
                <div className="p-10 sm:p-12 text-center flex flex-col items-center">
                  <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4">
                    <PlayCircle className="w-8 h-8 text-blue-500" />
                  </div>
                  <h3 className="font-bold text-slate-900 mb-1">
                    No hay talleres asignados
                  </h3>
                  <p className="text-sm text-slate-500 max-w-sm">
                    Asigna el primer lote de prendas a un taller para comenzar la confección.
                  </p>
                  <AsignarTallerModal
                    ordenId={orden.id}
                    talleres={talleresConCarga}
                    pendientes={pendientesPorAsignar}
                    isFirst={true}
                    mostrarPrecios={mostrarPrecios}
                    insumos={insumos}
                    variantesOrden={variantes}
                    variantesDisponibles={variantesDisponiblesOrden}
                    insumosOverrides={insumosOverrides}
                  />
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {orden.asignaciones.map((asig) => {
                    const recibido = asig.estadoLote === "ENTREGADO";
                    const estadoFecha = getEstadoFechaLote(
                      asig.fechaEntregaEsperada,
                      asig.estadoLote
                    );
                    const pago = calcularPagoLote(asig);
                    const mermasLote = asig.mermas ?? 0;
                    const coloresLote = parseVariantes(asig.coloresAsignados);
                    const variantesDisponiblesLote = calcularVariantesDisponiblesOrden(
                      variantes,
                      orden.asignaciones,
                      asig.id
                    );
                    const contactoWa = !recibido
                      ? getContactoLinks(
                          asig.taller.telefono,
                          construirMensajeWhatsAppLote({
                            tipo: estadoFecha.urgent ? "RECORDATORIO" : "ENVIO",
                            tallerNombre: asig.taller.nombre,
                            empresaNombre: empresa.nombre,
                            ordenNombre: nombre,
                            prendaNombre: orden.referencia.nombrePrenda,
                            cantidad: asig.cantidadAsignada,
                            coloresAsignados: asig.coloresAsignados,
                            fechaEntrega: asig.fechaEntregaEsperada,
                            insumosEntregados: asig.insumosEntregados,
                          })
                        )
                      : null;

                    return (
                      <div key={asig.id} className="p-4 sm:p-5">
                        <div className="flex justify-between items-start gap-3 mb-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/talleres/${asig.tallerId}`}
                                className="font-bold text-slate-900 text-base sm:text-lg hover:text-blue-600 truncate block"
                              >
                                {asig.taller.nombre}
                              </Link>
                              {asig.esReproceso && (
                                <span className="text-[10px] font-bold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0">
                                  Reproceso
                                </span>
                              )}
                            </div>
                            <div className="text-xs sm:text-sm text-slate-500 font-medium flex flex-wrap items-center gap-x-2.5 gap-y-1.5 mt-1">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5 text-slate-400" /> Envío{" "}
                                {fmtFecha(asig.fechaEnvio)}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold border ${estadoFecha.badgeClass}`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${estadoFecha.dotClass}`}
                                />
                                {estadoFecha.label}
                              </span>
                            </div>
                          </div>
                          <span
                            className={`px-2.5 py-1 text-xs font-bold rounded-full shrink-0 ${
                              recibido
                                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                            }`}
                          >
                            {recibido ? "Recibido" : "En taller"}
                          </span>
                        </div>

                        {coloresLote.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 mb-3">
                            {coloresLote.map((c, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold"
                              >
                                {c.cantidad !== null && (
                                  <strong className="text-slate-900">{c.cantidad}x</strong>
                                )}
                                <span>{c.detalle}</span>
                              </span>
                            ))}
                          </div>
                        )}

                        <div
                          className={`grid grid-cols-2 ${
                            mostrarPrecios ? "sm:grid-cols-4" : "sm:grid-cols-2"
                          } gap-3 text-sm p-3 sm:p-4 bg-slate-50 rounded-xl`}
                        >
                          <div>
                            <p className="text-slate-500 text-[11px] font-bold uppercase mb-0.5">
                              Asignadas
                            </p>
                            <p className="font-bold text-slate-900">
                              {asig.cantidadAsignada} uds
                            </p>
                          </div>
                          {mostrarPrecios && (
                            <>
                              <div>
                                <p className="text-slate-500 text-[11px] font-bold uppercase mb-0.5">
                                  Precio U.
                                </p>
                                <p className="font-bold text-slate-900">
                                  {fmtDinero(asig.precioUnitario)}
                                </p>
                              </div>
                              <div>
                                <p className="text-slate-500 text-[11px] font-bold uppercase mb-0.5">
                                  Total neto
                                </p>
                                <p className="font-bold text-indigo-700">
                                  {fmtDinero(pago.totalNeto)}
                                </p>
                                {pago.totalAbonado > 0 && (
                                  <p className="text-[11px] text-emerald-700 font-semibold">
                                    Abonado: {fmtDinero(pago.totalAbonado)}
                                  </p>
                                )}
                              </div>
                            </>
                          )}
                          <div>
                            <p className="text-slate-500 text-[11px] font-bold uppercase mb-0.5">
                              Recibidas
                            </p>
                            {recibido ? (
                              <div className="space-y-0.5">
                                <p className="flex items-center gap-1 text-emerald-600 font-bold">
                                  <CheckCircle2 className="w-4 h-4 shrink-0" />{" "}
                                  {asig.cantidadBuena}
                                  {(asig.reprocesos ?? 0) > 0 && (
                                    <span className="text-amber-600 text-xs font-semibold">
                                      +{asig.reprocesos} rep.
                                    </span>
                                  )}
                                </p>
                                {mermasLote > 0 && (
                                  <p className="text-[11px] font-bold text-rose-600">
                                    -{mermasLote} merma{mermasLote === 1 ? "" : "s"}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <p className="font-semibold text-slate-400">Pendiente</p>
                            )}
                          </div>
                        </div>

                        {mostrarPrecios && (asig.descuentoReproceso || 0) > 0 && (
                          <div className="mt-3 text-[11px] font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-lg inline-flex items-center ring-1 ring-rose-200 mr-2">
                            Se descontaron {fmtDinero(asig.descuentoReproceso!)} (Ajuste
                            Interno)
                          </div>
                        )}

                        {mermasLote > 0 && asig.motivoMerma && (
                          <div className="text-xs text-rose-700 bg-rose-50 px-3 py-2 rounded-lg mt-3 font-medium ring-1 ring-rose-200">
                            <span className="font-bold uppercase tracking-wider text-[10px] block mb-0.5">
                              Motivo de Merma
                            </span>
                            {asig.motivoMerma}
                          </div>
                        )}

                        {asig.notasReproceso && (
                          <div className="text-xs text-amber-700 bg-amber-50 px-3 py-2 rounded-lg mt-3 font-medium ring-1 ring-amber-200">
                            <span className="font-bold uppercase tracking-wider text-[10px] block mb-0.5">
                              Nota de Reproceso
                            </span>
                            {asig.notasReproceso}
                          </div>
                        )}

                        {asig.insumosEntregados && (
                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                              Insumos entregados:
                            </span>
                            {asig.insumosEntregados.split("|").map((item, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center text-xs font-semibold bg-indigo-50/70 text-indigo-800 border border-indigo-100 px-2.5 py-0.5 rounded-md"
                              >
                                {item.trim()}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-start sm:justify-end gap-2">
                          {contactoWa && (
                            <a
                              href={contactoWa.whatsappHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80 transition-colors"
                              title={
                                estadoFecha.urgent
                                  ? "Enviar recordatorio por WhatsApp"
                                  : "Enviar detalle por WhatsApp"
                              }
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              WhatsApp
                            </a>
                          )}

                          <DescargarRemisionLotePdfButton
                            empresaNombre={empresa.nombre}
                            empresaNit={empresa.nit}
                            ordenNombre={nombre}
                            referenciaCodigo={orden.referencia.codigo}
                            referenciaNombre={orden.referencia.nombrePrenda}
                            disenoArchivoUrl={orden.referencia.disenoArchivoUrl}
                            tallerNombre={asig.taller.nombre}
                            tallerTelefono={asig.taller.telefono}
                            tallerDireccion={asig.taller.direccion}
                            cantidadAsignada={asig.cantidadAsignada}
                            coloresAsignados={asig.coloresAsignados}
                            insumosEntregados={asig.insumosEntregados}
                            fechaEnvio={asig.fechaEnvio.toISOString()}
                            fechaEntregaEsperada={
                              asig.fechaEntregaEsperada
                                ? asig.fechaEntregaEsperada.toISOString()
                                : null
                            }
                            precioUnitario={asig.precioUnitario}
                            esReproceso={asig.esReproceso}
                            mostrarPrecios={mostrarPrecios}
                          />

                          {mostrarPrecios && (
                            <PagosLoteModal
                              asignacionId={asig.id}
                              titulo={asig.taller.nombre}
                              subtitulo={`${pago.unidadesPagables} uds pagables`}
                              totalNeto={pago.totalNeto}
                              totalAbonado={pago.totalAbonado}
                              saldoPendiente={pago.saldoPendiente}
                              estadoPago={asig.estadoPago}
                              abonos={asig.abonos.map((ab) => ({
                                id: ab.id,
                                monto: ab.monto,
                                fecha: ab.fecha.toISOString(),
                                nota: ab.nota,
                              }))}
                              permiteEliminar={permiteEliminar}
                            />
                          )}

                          {!recibido && (
                            <>
                              <EditarLoteModal
                                asignacion={asig}
                                talleres={talleresConCarga}
                                pendientesOrden={pendientesPorAsignar}
                                totalAbonado={pago.totalAbonado}
                                mostrarPrecios={mostrarPrecios}
                                insumos={insumos}
                                variantesOrden={variantes}
                                variantesDisponibles={variantesDisponiblesLote}
                                insumosOverrides={insumosOverrides}
                              />
                              {permiteEliminar && asig.abonos.length === 0 && (
                                <DeleteConfirmModal
                                  action={async () => {
                                    "use server";
                                    const { deleteAsignacion } = await import(
                                      "@/app/actions/asignacionActions"
                                    );
                                    const res = await deleteAsignacion(asig.id);
                                    if (res?.error) throw new Error(res.error);
                                  }}
                                  title="¿Anular este lote?"
                                  description={`Se eliminará la asignación de ${asig.cantidadAsignada} prendas a ${asig.taller.nombre}.`}
                                  iconOnly={true}
                                />
                              )}
                              <ConciliarLoteModal
                                asignacion={asig}
                                talleres={talleres}
                                mostrarPrecios={mostrarPrecios}
                              />
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
