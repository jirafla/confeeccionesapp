import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Phone,
  MapPin,
  Factory,
  Star,
  MessageCircle,
  Clock,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import TallerEditModal from "@/components/TallerEditModal";
import DeleteConfirmModal from "@/components/DeleteConfirmModal";
import { nombreOrden } from "@/lib/ordenes";
import {
  calcularDesempenoTaller,
  calcularPagoLote,
  getCapacidadInfo,
  getContactoLinks,
} from "@/lib/talleres";
import { requireAuth } from "@/lib/auth";
import { canViewCosts, canDelete } from "@/lib/permissions";
import TallerAsignacionesClient, {
  TallerAsignacionCard,
} from "./TallerAsignacionesClient";
import ExportarPagosTalleresExcelButton from "@/components/ExportarPagosTalleresExcelButton";
import DescargarLiquidacionTallerPdfButton, {
  LiquidacionLoteRow,
} from "./DescargarLiquidacionTallerPdfButton";

export default async function DetalleTaller({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user, empresa } = await requireAuth();
  const mostrarPrecios = canViewCosts(user.rol);
  const permiteEliminar = canDelete(user.rol);
  const { id } = await params;

  const taller = await prisma.taller.findUnique({
    where: { id, empresaId: empresa.id },
    include: {
      asignaciones: {
        include: {
          abonos: { orderBy: { fecha: "desc" } },
          orden: {
            include: { referencia: true, cliente: true },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!taller) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-500 font-medium">
          Taller no encontrado o no tienes permiso.
        </p>
        <Link
          href="/talleres"
          className="text-blue-600 hover:underline mt-2 inline-block"
        >
          Volver a Talleres
        </Link>
      </div>
    );
  }

  const cap = getCapacidadInfo(taller.capacidad);
  const CapIcon = cap?.icon;
  const contacto = getContactoLinks(taller.telefono);
  const desempeno = calcularDesempenoTaller(taller.asignaciones);

  const asignacionesCards: TallerAsignacionCard[] = [];
  const liquidacionRows: LiquidacionLoteRow[] = [];

  for (const a of taller.asignaciones) {
    const pago = calcularPagoLote(a);
    const ordNombre = nombreOrden(a.orden);
    const mermas = a.mermas ?? 0;

    asignacionesCards.push({
      id: a.id,
      ordenId: a.ordenId,
      ordenHref: `/ordenes/${a.ordenId}${a.orden.estado === "ENTREGADO" ? "/resumen" : ""}`,
      ordenNombre: ordNombre,
      prendaNombre: a.orden.referencia.nombrePrenda || null,
      clienteNombre: a.orden.cliente.nombre,
      fechaEnvio: a.fechaEnvio.toISOString(),
      fechaEntregaEsperada: a.fechaEntregaEsperada
        ? a.fechaEntregaEsperada.toISOString()
        : null,
      estadoLote: a.estadoLote,
      estadoPago: a.estadoPago,
      esReproceso: a.esReproceso,
      cantidadAsignada: a.cantidadAsignada,
      cantidadBuena: a.cantidadBuena || 0,
      mermas,
      unidadesPagables: pago.unidadesPagables,
      descuentoReproceso: pago.descuento,
      totalNeto: pago.totalNeto,
      totalAbonado: pago.totalAbonado,
      saldoPendiente: pago.saldoPendiente,
      abonos: a.abonos.map((ab) => ({
        id: ab.id,
        monto: ab.monto,
        fecha: ab.fecha.toISOString(),
        nota: ab.nota,
      })),
    });

    liquidacionRows.push({
      id: a.id,
      ordenNombre: ordNombre,
      prendaNombre: a.orden.referencia.nombrePrenda || null,
      clienteNombre: a.orden.cliente.nombre,
      fechaEnvio: a.fechaEnvio.toISOString(),
      estadoLote: a.estadoLote,
      cantidadAsignada: a.cantidadAsignada,
      mermas,
      unidadesPagables: pago.unidadesPagables,
      precioUnitario: a.precioUnitario,
      descuentoReproceso: pago.descuento,
      totalNeto: pago.totalNeto,
      totalAbonado: pago.totalAbonado,
      saldoPendiente: pago.saldoPendiente,
    });
  }

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-500">
      <div className="flex items-start gap-2 sm:gap-3 min-w-0">
        <Link
          href="/talleres"
          title="Volver a talleres"
          aria-label="Volver a talleres"
          className="mt-1 p-1.5 -ml-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 inline-flex items-center justify-center sm:justify-start gap-1 min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 sm:px-2"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="hidden sm:inline text-sm font-medium">Volver</span>
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider truncate">
            Perfil del Taller
          </p>
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h1
              className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight truncate"
              title={taller.nombre}
            >
              {taller.nombre}
            </h1>
            {taller.destacado && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 shrink-0">
                <Star className="w-3.5 h-3.5 fill-current text-amber-500" />
                Destacado
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* Columna Izquierda - Información y Acciones */}
        <div className="lg:col-span-1 space-y-5">
          <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200/80">
            <div className="flex items-center gap-3 mb-4">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  taller.destacado
                    ? "bg-amber-100 text-amber-600"
                    : "bg-indigo-50 text-indigo-600"
                }`}
              >
                <Factory className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  className="text-lg font-bold text-slate-900 truncate"
                  title={taller.nombre}
                >
                  {taller.nombre}
                </h2>
                {cap && CapIcon && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 mt-1 rounded-md text-xs font-bold ${cap.badgeCls}`}
                  >
                    <CapIcon className="w-3.5 h-3.5" />
                    Capacidad {cap.label} ({cap.desc})
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-3 text-sm text-slate-600 mb-5">
              <p className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate">
                  {taller.telefono || "Sin teléfono registrado"}
                </span>
              </p>
              <p className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span>{taller.direccion || "Sin dirección registrada"}</span>
              </p>
            </div>

            {contacto && (
              <div className="grid grid-cols-2 gap-2.5 mb-5">
                <a
                  href={contacto.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
                <a
                  href={contacto.telHref}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/80 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Llamar
                </a>
              </div>
            )}

            <div className="space-y-3 mt-4">
              <TallerEditModal taller={taller} />

              {permiteEliminar && taller.asignaciones.length === 0 && (
                <DeleteConfirmModal
                  action={async () => {
                    "use server";
                    const { user: currentUser, empresa: currentEmpresa } =
                      await requireAuth();
                    if (!canDelete(currentUser.rol)) return;
                    await prisma.taller.delete({
                      where: { id: taller.id, empresaId: currentEmpresa.id },
                    });
                    redirect("/talleres");
                  }}
                  title="¿Eliminar taller?"
                  description={`Estás a punto de eliminar permanentemente a ${taller.nombre}. Esta acción no se puede deshacer.`}
                  buttonText="Eliminar Taller"
                />
              )}
              {permiteEliminar && taller.asignaciones.length > 0 && (
                <p className="text-[10px] text-center text-slate-400 mt-2">
                  No puedes eliminar este taller porque tiene asignaciones.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Columna Derecha - Rendimiento + Lotes Asignados */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Asignaciones ({taller.asignaciones.length})
            </h2>
            {mostrarPrecios && liquidacionRows.length > 0 && (
              <div className="flex items-center gap-2">
                <ExportarPagosTalleresExcelButton
                  tallerId={taller.id}
                  tallerNombre={taller.nombre}
                  compact={true}
                />
                <DescargarLiquidacionTallerPdfButton
                  empresaNombre={empresa.nombre}
                  empresaNit={empresa.nit}
                  tallerNombre={taller.nombre}
                  tallerTelefono={taller.telefono}
                  tallerDireccion={taller.direccion}
                  lotes={liquidacionRows}
                  compact={true}
                />
              </div>
            )}
          </div>

          {/* Tira de Rendimiento del Taller */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="bg-white p-2.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-[9px] sm:text-xs font-bold text-slate-400 uppercase tracking-normal sm:tracking-wider">
                  Carga activa
                </span>
                <Clock className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              </div>
              <p className="text-base sm:text-xl font-black text-slate-900">
                {desempeno.lotesActivos} {desempeno.lotesActivos === 1 ? "lote" : "lotes"}
              </p>
              <p className="text-[11px] text-slate-500 font-medium leading-tight">
                {desempeno.prendasActivas > 0
                  ? `${desempeno.prendasActivas.toLocaleString("es-CO")} prendas`
                  : "Disponible"}
              </p>
            </div>

            <div className="bg-white p-2.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-[9px] sm:text-xs font-bold text-slate-400 uppercase tracking-normal sm:tracking-wider">
                  Calidad
                </span>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              </div>
              <p className="text-base sm:text-xl font-black text-slate-900">
                {desempeno.tasaCalidad !== null ? `${desempeno.tasaCalidad}%` : "Sin historial"}
              </p>
              <p className="text-[11px] text-slate-500 font-medium leading-tight">
                {desempeno.lotesRecibidos > 0
                  ? `En ${desempeno.lotesRecibidos} recibidos`
                  : "Sin reprocesos"}
              </p>
            </div>

            <div className="bg-white p-2.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-[9px] sm:text-xs font-bold text-slate-400 uppercase tracking-normal sm:tracking-wider">
                  Puntualidad
                </span>
                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              </div>
              <p className="text-base sm:text-xl font-black text-slate-900">
                {desempeno.tasaPuntualidad !== null
                  ? `${desempeno.tasaPuntualidad}%`
                  : "En medición"}
              </p>
              <p className="text-[11px] text-slate-500 font-medium leading-tight">
                {desempeno.lotesEvaluadosPuntualidad > 0
                  ? `${desempeno.lotesEvaluadosPuntualidad} ${desempeno.lotesEvaluadosPuntualidad === 1 ? "entrega" : "entregas"}`
                  : "Al conciliar"}
              </p>
            </div>
          </div>

          <TallerAsignacionesClient
            asignaciones={asignacionesCards}
            mostrarPrecios={mostrarPrecios}
            permiteEliminar={permiteEliminar}
          />
        </div>
      </div>
    </div>
  );
}
