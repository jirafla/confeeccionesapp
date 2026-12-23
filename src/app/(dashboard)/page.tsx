import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { 
  Plus, 
  Factory, 
  CheckCircle2, 
  Clock, 
  PackageCheck, 
  ArrowRight,
  Shirt,
  Calendar,
  AlertCircle,
  AlertTriangle,
  Scissors,
  Crown,
  MessageCircle,
} from "lucide-react";
import DashboardCharts from "@/components/DashboardCharts";
import PaginacionHistorial from "@/components/PaginacionHistorial";
import FiltroPeriodoDashboard from "@/components/FiltroPeriodoDashboard";
import ExportarProduccionExcelButton from "@/components/ExportarProduccionExcelButton";
import LotesPorEntregarPanel, { LotePendienteDashboard } from "@/components/LotesPorEntregarPanel";
import { requireAuth } from "@/lib/auth";
import { nombreOrden } from "@/lib/ordenes";
import { getPlanEfectivo, getSoporteWhatsAppUrl } from "@/lib/planes";
import {
  APP_TIMEZONE,
  getFechaPartsColombia,
  getFinDiaColombia,
  getRangoMesColombia,
} from "@/lib/dates";
import { Prisma } from "@prisma/client";

const fmtFecha = (d: Date) =>
  d.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: APP_TIMEZONE,
  });

const NOMBRES_MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

export default async function Home(props: {
  searchParams: Promise<{ q?: string; p?: string; mes?: string; anio?: string }>;
}) {
  const [{ empresa }, searchParams] = await Promise.all([
    requireAuth(),
    props.searchParams,
  ]);
  const page = Math.max(1, parseInt(searchParams.p || "1") || 1);
  const query = (searchParams.q || "").trim();
  const TAKE = 15;

  const ahora = new Date();
  const { year: anioActual, month: mesActual } = getFechaPartsColombia(ahora);

  const mesParsed = parseInt(searchParams.mes || "");
  const anioParsed = parseInt(searchParams.anio || "");

  const mesSeleccionado = mesParsed >= 1 && mesParsed <= 12 ? mesParsed : mesActual;
  const anioSeleccionado = anioParsed >= 2000 && anioParsed <= 2100 ? anioParsed : anioActual;

  const { inicioMes, finMes } = getRangoMesColombia(anioSeleccionado, mesSeleccionado);
  const nombrePeriodo = `${NOMBRES_MESES[mesSeleccionado - 1]} ${anioSeleccionado}`;

  const planInfo = getPlanEfectivo(empresa);
  const mostrarBannerPlan =
    planInfo.planEfectivo === "FREE" ||
    (planInfo.planEfectivo === "PREMIUM" &&
      planInfo.diasRestantes !== null &&
      planInfo.diasRestantes <= 5);
  const whatsappPlanUrl = mostrarBannerPlan
    ? getSoporteWhatsAppUrl({
        empresaNombre: empresa.nombre,
        empresaId: empresa.id,
        motivo: planInfo.estaVencido
          ? "Renovar Plan Premium vencido"
          : planInfo.planEfectivo === "PREMIUM"
          ? `Renovar Plan Premium (vence en ${planInfo.diasRestantes} día(s))`
          : "Activar Plan Premium (Mensual o Anual)",
      })
    : "";

  const historialWhere: Prisma.OrdenProduccionWhereInput = {
    empresaId: empresa.id,
    estado: "ENTREGADO",
    AND: [
      {
        OR: [
          { fechaEntregado: { gte: inicioMes, lt: finMes } },
          { fechaEntregado: null, updatedAt: { gte: inicioMes, lt: finMes } }
        ]
      },
      ...(query ? [{
        OR: [
          { referencia: { nombrePrenda: { contains: query, mode: 'insensitive' as const } } },
          { referencia: { codigo: { contains: query, mode: 'insensitive' as const } } },
          { cliente: { nombre: { contains: query, mode: 'insensitive' as const } } },
          { asignaciones: { some: { taller: { nombre: { contains: query, mode: 'insensitive' as const } } } } }
        ]
      }] : [])
    ]
  };

  const [totalTalleres, ordenes, totalHistorial, ordenesEntregadas] = await Promise.all([
    prisma.taller.count({ where: { empresaId: empresa.id } }),
    prisma.ordenProduccion.findMany({
      where: {
        empresaId: empresa.id,
        OR: [
          { estado: { in: ["CORTE", "CONFECCION"] } },
          { createdAt: { gte: inicioMes, lt: finMes } },
          { estado: "ENTREGADO", fechaEntregado: { gte: inicioMes, lt: finMes } },
          {
            estado: "ENTREGADO",
            fechaEntregado: null,
            updatedAt: { gte: inicioMes, lt: finMes },
          },
        ],
      },
      select: {
        id: true,
        consecutivo: true,
        estado: true,
        cantidadTotal: true,
        createdAt: true,
        updatedAt: true,
        fechaEntregado: true,
        cliente: { select: { nombre: true } },
        referencia: { select: { codigo: true, nombrePrenda: true } },
        asignaciones: {
          select: {
            id: true,
            tallerId: true,
            cantidadAsignada: true,
            cantidadBuena: true,
            coloresAsignados: true,
            estadoLote: true,
            fechaEnvio: true,
            fechaEntregaEsperada: true,
            esReproceso: true,
            taller: { select: { nombre: true, telefono: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.ordenProduccion.count({ where: historialWhere }),
    prisma.ordenProduccion.findMany({
      where: historialWhere,
      select: {
        id: true,
        consecutivo: true,
        cantidadTotal: true,
        fechaEntregado: true,
        updatedAt: true,
        cliente: { select: { nombre: true } },
        referencia: { select: { id: true, codigo: true } },
        asignaciones: {
          select: {
            cantidadBuena: true,
            taller: { select: { nombre: true } },
          },
        },
      },
      orderBy: { fechaEntregado: "desc" },
      take: TAKE,
      skip: (page - 1) * TAKE,
    }),
  ]);

  const talleresActivosIds = new Set<string>();
  let totalLotesEnConfeccion = 0;
  for (const o of ordenes) {
    if (o.estado === "ENTREGADO") continue;
    for (const a of o.asignaciones) {
      if (a.estadoLote === "ASIGNADO") {
        talleresActivosIds.add(a.tallerId);
        totalLotesEnConfeccion += 1;
      }
    }
  }
  const talleresConOrdenes = talleresActivosIds.size;
  const talleresSinOrdenes = Math.max(0, totalTalleres - talleresConOrdenes);

  // Trabajo activo (en curso)
  const ordenesCorteList = ordenes.filter(o => o.estado === "CORTE");
  const ordenesConfeccionList = ordenes.filter(o => o.estado === "CONFECCION");

  // Lotes activos por entregar ordenados por fecha pactada más próxima / vencida
  const lotesPendientesDashboard: LotePendienteDashboard[] = ordenes
    .filter(o => o.estado !== "ENTREGADO")
    .flatMap(o =>
      o.asignaciones
        .filter(a => a.estadoLote === "ASIGNADO")
        .map(a => ({
          id: a.id,
          ordenId: o.id,
          ordenNombre: nombreOrden(o),
          prendaNombre: o.referencia.nombrePrenda || null,
          clienteNombre: o.cliente.nombre,
          tallerId: a.tallerId,
          tallerNombre: a.taller.nombre,
          tallerTelefono: a.taller.telefono || null,
          cantidadAsignada: a.cantidadAsignada,
          coloresAsignados: a.coloresAsignados || null,
          fechaEnvio: a.fechaEnvio.toISOString(),
          fechaEntregaEsperada: a.fechaEntregaEsperada
            ? a.fechaEntregaEsperada.toISOString()
            : null,
          esReproceso: Boolean(a.esReproceso),
        }))
    )
    .sort((a, b) => {
      const ta = a.fechaEntregaEsperada
        ? new Date(a.fechaEntregaEsperada).getTime()
        : Number.MAX_SAFE_INTEGER;
      const tb = b.fechaEntregaEsperada
        ? new Date(b.fechaEntregaEsperada).getTime()
        : Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });

  const finDeHoy = getFinDiaColombia(ahora);
  const lotesUrgentesCount = lotesPendientesDashboard.filter(
    (l) => l.fechaEntregaEsperada && new Date(l.fechaEntregaEsperada) <= finDeHoy
  ).length;

  // Órdenes entregadas en el Mes y Año seleccionados
  const ordenesEntregadasMes = ordenes.filter(o => {
    if (o.estado !== "ENTREGADO") return false;
    const fechaRef = o.fechaEntregado || o.updatedAt;
    return fechaRef >= inicioMes && fechaRef < finMes;
  });

  const prendasEnCorte = ordenesCorteList.reduce((acc, o) => acc + o.cantidadTotal, 0);
  const prendasEnConfeccion = ordenesConfeccionList.reduce((acc, o) => acc + o.cantidadTotal, 0);
  const prendasEntregadasMes = ordenesEntregadasMes.reduce((acc, o) => {
    const buenasOrden = o.asignaciones.reduce((sum, a) => sum + (a.cantidadBuena || 0), 0);
    return acc + (buenasOrden > 0 ? buenasOrden : o.cantidadTotal);
  }, 0);

  // Órdenes del período para el gráfico de Producción vs Recibidas del mes
  const ordenesDelPeriodo = ordenes.filter(o => {
    const creadaEnMes = o.createdAt >= inicioMes && o.createdAt < finMes;
    const fechaEntregaRef = o.fechaEntregado || o.updatedAt;
    const entregadaEnMes = o.estado === "ENTREGADO" && fechaEntregaRef >= inicioMes && fechaEntregaRef < finMes;
    return creadaEnMes || entregadaEnMes;
  });

  const totalPrendasMes = ordenesDelPeriodo.reduce((acc, o) => acc + o.cantidadTotal, 0);
  const prendasBuenasMes = ordenesDelPeriodo.reduce((acc, o) => 
    acc + o.asignaciones.reduce((sum, a) => sum + (a.cantidadBuena || 0), 0), 0);

  const totalPages = Math.ceil(totalHistorial / TAKE);

  // Data for charts (Corte activo, Confección activa y Entregadas en el mes seleccionado)
  const ordenesPorEstado = [
    { name: "Corte", value: ordenesCorteList.length, fill: "#f97316" },
    { name: "Confección", value: ordenesConfeccionList.length, fill: "#3b82f6" },
    { name: `Entregado (${NOMBRES_MESES[mesSeleccionado - 1]})`, value: ordenesEntregadasMes.length, fill: "#22c55e" }
  ].filter(item => item.value > 0);

  const datosProduccion = [
    { name: NOMBRES_MESES[mesSeleccionado - 1], total: totalPrendasMes, pagado: prendasBuenasMes }
  ];

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-500">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight truncate">
            Panel de Control
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5 line-clamp-2 leading-snug">
            Resumen de producción, talleres y entregas de {nombrePeriodo}.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ExportarProduccionExcelButton
            mesSeleccionado={mesSeleccionado}
            anioSeleccionado={anioSeleccionado}
            nombrePeriodo={nombrePeriodo}
          />
          <Link
            href="/ordenes/nuevo"
            title="Nueva Orden"
            aria-label="Nueva Orden"
            className="flex items-center justify-center gap-2 bg-blue-600 text-white p-2.5 sm:px-4 sm:py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm"
          >
            <Plus className="w-5 h-5 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">Nueva Orden</span>
          </Link>
        </div>
      </div>

      {/* FILTRO DE PERÍODO (MES Y AÑO) */}
      <FiltroPeriodoDashboard
        mesSeleccionado={mesSeleccionado}
        anioSeleccionado={anioSeleccionado}
        mesActual={mesActual}
        anioActual={anioActual}
      />

      {/* AVISO COMPACTO DE PLAN (SOLO EN FREE O PREMIUM PRÓXIMO A VENCER) */}
      {mostrarBannerPlan && (
        <div
          className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            planInfo.estaVencido ||
            (planInfo.planEfectivo === "PREMIUM" && (planInfo.diasRestantes ?? 99) <= 5)
              ? "bg-amber-50/90 border-amber-200"
              : "bg-gradient-to-r from-indigo-50 via-white to-blue-50/80 border-indigo-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                planInfo.estaVencido || planInfo.planEfectivo === "PREMIUM"
                  ? "bg-amber-100 text-amber-700"
                  : "bg-indigo-600 text-white"
              }`}
            >
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 leading-snug">
                {planInfo.estaVencido
                  ? "Tu Plan Premium venció · Modo Free activo"
                  : planInfo.planEfectivo === "PREMIUM"
                  ? `Tu Plan Premium vence en ${planInfo.diasRestantes} ${
                      planInfo.diasRestantes === 1 ? "día" : "días"
                    }`
                  : "Estás en el Plan Free (1 orden/mes · Finanzas bloqueado)"}
              </p>
              <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                {planInfo.planEfectivo === "PREMIUM"
                  ? "Renueva tu plan Mensual o Anual para no perder el acceso a Finanzas ni a creaciones ilimitadas."
                  : "Activa Plan Premium (Mensual o Anual) para desbloquear órdenes ilimitadas, control de finanzas, ganancias y equipo."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/configuracion?tab=plan"
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Ver mi plan
            </Link>
            <a
              href={whatsappPlanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{planInfo.planEfectivo === "PREMIUM" ? "Renovar" : "Activar Premium"}</span>
            </a>
          </div>
        </div>
      )}

      {/* SECCIÓN 1: KPIS DE TALLERES */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <Factory className="w-4 h-4 text-indigo-600" />
              Estado de Talleres
            </h2>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500">
              En tiempo real
            </span>
          </div>
          <Link href="/talleres" className="text-xs font-semibold text-blue-600 hover:underline shrink-0 inline-flex items-center min-h-[36px] py-1.5 px-1">
            Gestionar talleres →
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Total Talleres
              </span>
              <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0">
                <Factory className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular text-slate-900">
                {totalTalleres}
              </p>
              <p className="text-xs text-slate-500 mt-1">Talleres registrados</p>
            </div>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Con Órdenes
              </span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular text-slate-900">
                {talleresConOrdenes}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Con lotes en confección
              </p>
            </div>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Sin Órdenes
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular text-slate-900">
                {talleresSinOrdenes}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Disponibles para asignar
              </p>
            </div>
          </div>

          <a
            href="#entregas-talleres"
            className={`group p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between ${
              lotesUrgentesCount > 0
                ? "bg-rose-50/75 border-rose-300/90 shadow-[0_1px_2px_rgba(190,18,60,0.08)] hover:border-rose-400 hover:shadow-[0_6px_16px_-6px_rgba(190,18,60,0.18)]"
                : "bg-white border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:shadow-[0_6px_16px_-6px_rgba(15,23,42,0.08)]"
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span
                className={`text-[11px] font-bold uppercase tracking-wider ${
                  lotesUrgentesCount > 0 ? "text-rose-700" : "text-slate-500"
                }`}
              >
                Entregas Hoy / Vencidas
              </span>
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  lotesUrgentesCount > 0
                    ? "bg-rose-100 text-rose-600"
                    : "bg-emerald-50 text-emerald-600"
                }`}
              >
                {lotesUrgentesCount > 0 ? (
                  <AlertTriangle className="w-4 h-4" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
              </div>
            </div>
            <div className="mt-3">
              <p
                className={`text-2xl sm:text-3xl font-extrabold tracking-tight tabular ${
                  lotesUrgentesCount > 0 ? "text-rose-600" : "text-slate-900"
                }`}
              >
                {lotesUrgentesCount}
              </p>
              <p
                className={`text-xs font-medium mt-1 ${
                  lotesUrgentesCount > 0 ? "text-rose-700" : "text-slate-500"
                }`}
              >
                {lotesUrgentesCount > 0
                  ? "Requieren seguimiento hoy"
                  : "Sin atrasos ni entregas hoy"}
              </p>
            </div>
          </a>
        </div>
      </div>

      {/* SECCIÓN 2: AVANCE DE PRODUCCIÓN (CLICABLES CON FILTRO A ÓRDENES) */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider">
              Avance de Producción
            </h2>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500">
              Activos + {NOMBRES_MESES[mesSeleccionado - 1]}
            </span>
          </div>
          <Link href="/ordenes" className="text-xs font-semibold text-blue-600 hover:underline shrink-0 inline-flex items-center min-h-[36px] py-1.5 px-1">
            Ver todas las órdenes →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <Link
            href="/ordenes?estado=CORTE"
            className="group relative overflow-hidden bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:shadow-[0_6px_16px_-6px_rgba(15,23,42,0.08)] transition-all flex flex-col justify-between"
          >
            <span className="absolute inset-x-0 top-0 h-[3px] bg-orange-500" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Órdenes en Corte
              </span>
              <div className="w-8 h-8 rounded-xl bg-orange-50 flex items-center justify-center text-orange-600 group-hover:scale-105 transition-transform shrink-0">
                <Scissors className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-end justify-between">
              <div>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular text-slate-900">
                  {ordenesCorteList.length}
                </p>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  <span className="tabular font-semibold text-slate-700">
                    {prendasEnCorte.toLocaleString("es-CO")}
                  </span>{" "}
                  prendas en corte
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-orange-500 group-hover:translate-x-1 transition-all" />
            </div>
          </Link>

          <Link
            href="/ordenes?estado=CONFECCION"
            className="group relative overflow-hidden bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:shadow-[0_6px_16px_-6px_rgba(15,23,42,0.08)] transition-all flex flex-col justify-between"
          >
            <span className="absolute inset-x-0 top-0 h-[3px] bg-blue-600" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Lotes en Talleres
              </span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 group-hover:scale-105 transition-transform shrink-0">
                <Shirt className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-end justify-between">
              <div>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular text-slate-900">
                  {totalLotesEnConfeccion}
                </p>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  <span className="tabular font-semibold text-slate-700">
                    {ordenesConfeccionList.length}
                  </span>{" "}
                  {ordenesConfeccionList.length === 1 ? "orden" : "órdenes"} (
                  <span className="tabular">
                    {prendasEnConfeccion.toLocaleString("es-CO")}
                  </span>{" "}
                  uds)
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
            </div>
          </Link>

          <Link
            href="/ordenes?estado=ENTREGADO"
            className="group relative overflow-hidden bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:shadow-[0_6px_16px_-6px_rgba(15,23,42,0.08)] transition-all flex flex-col justify-between"
          >
            <span className="absolute inset-x-0 top-0 h-[3px] bg-emerald-500" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Entregadas ({NOMBRES_MESES[mesSeleccionado - 1]})
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:scale-105 transition-transform shrink-0">
                <PackageCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-end justify-between">
              <div>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular text-slate-900">
                  {ordenesEntregadasMes.length}
                </p>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  <span className="tabular font-semibold text-slate-700">
                    {prendasEntregadasMes.toLocaleString("es-CO")}
                  </span>{" "}
                  prendas en {NOMBRES_MESES[mesSeleccionado - 1].toLowerCase()}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-600 group-hover:translate-x-1 transition-all" />
            </div>
          </Link>
        </div>
      </div>

      {/* SECCIÓN 3: GRÁFICOS */}
      <DashboardCharts lotesPorEstado={ordenesPorEstado} datosProduccion={datosProduccion} />

      {/* SECCIÓN 4: TABLA CON PESTAÑAS (LOTES POR RECIBIR | HISTORIAL ENTREGADAS) */}
      <LotesPorEntregarPanel
        lotes={lotesPendientesDashboard}
        empresaNombre={empresa.nombre}
        nombrePeriodo={nombrePeriodo}
        totalHistorial={totalHistorial}
        query={query}
        defaultTab={page > 1 || lotesPendientesDashboard.length === 0 ? "HISTORIAL" : "LOTES"}
        historialContent={
          ordenesEntregadas.length === 0 ? (
            <div className="p-10 text-center flex flex-col items-center">
              <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 mb-3">
                <AlertCircle className="w-6 h-6" />
              </div>
              <p className="font-bold text-slate-800 text-sm">No se encontraron órdenes en {nombrePeriodo}</p>
              <p className="text-xs text-slate-500 max-w-sm mt-1">
                {query
                  ? "No hay órdenes entregadas en este mes que coincidan con la búsqueda."
                  : `Aún no se registran órdenes entregadas durante ${nombrePeriodo.toLowerCase()}.`}
              </p>
            </div>
          ) : (
            <>
              {/* Móvil: tarjetas */}
              <ul className="sm:hidden divide-y divide-slate-100">
                {ordenesEntregadas.map((orden) => {
                  const buenas = orden.asignaciones.reduce((sum, a) => sum + (a.cantidadBuena || 0), 0);
                  const fecha = orden.fechaEntregado || orden.updatedAt;
                  return (
                    <li key={orden.id}>
                      <Link href={`/ordenes/${orden.id}/resumen`} className="flex items-center gap-3 p-4 active:bg-slate-50">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                          <PackageCheck className="w-5 h-5 text-emerald-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-black text-slate-900 truncate">{nombreOrden(orden)}</p>
                          <p className="text-xs text-slate-500 truncate">{orden.cliente.nombre} • {fmtFecha(fecha)}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-bold text-emerald-700">{buenas}</p>
                          <p className="text-[11px] text-slate-400">/ {orden.cantidadTotal} uds</p>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className="bg-slate-50 text-[11px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100">
                    <tr>
                      <th className="py-3 px-4 sm:px-6">Orden</th>
                      <th className="py-3 px-4">Cliente</th>
                      <th className="py-3 px-4">Referencia</th>
                      <th className="py-3 px-4">Prendas</th>
                      <th className="py-3 px-4 hidden md:table-cell">Talleres</th>
                      <th className="py-3 px-4">Fecha Entrega</th>
                      <th className="py-3 px-4 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ordenesEntregadas.map((orden) => {
                      const buenas = orden.asignaciones.reduce((sum, a) => sum + (a.cantidadBuena || 0), 0);
                      const talleresNombres = Array.from(new Set(orden.asignaciones.map(a => a.taller.nombre)));
                      const fecha = orden.fechaEntregado || orden.updatedAt;

                      return (
                        <tr key={orden.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4 sm:px-6 font-black text-slate-900 whitespace-nowrap">
                            <Link href={`/ordenes/${orden.id}/resumen`} className="hover:text-blue-600 transition-colors">
                              {nombreOrden(orden)}
                            </Link>
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                            {orden.cliente.nombre}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                            <Link href={`/referencias/${orden.referencia.id}`} className="hover:text-blue-600 hover:underline flex items-center gap-1.5">
                              <Shirt className="w-3.5 h-3.5 text-slate-400" />
                              {orden.referencia.codigo}
                            </Link>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="font-bold text-emerald-700">{buenas}</span>
                            <span className="text-xs text-slate-400"> / {orden.cantidadTotal} uds</span>
                          </td>
                          <td className="py-3.5 px-4 hidden md:table-cell">
                            <div className="flex flex-wrap gap-1 max-w-xs">
                              {talleresNombres.length > 0 ? (
                                talleresNombres.map((tn, idx) => (
                                  <span key={idx} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium">
                                    {tn}
                                  </span>
                                ))
                              ) : (
                                <span className="text-xs text-slate-400">-</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 text-xs whitespace-nowrap">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              {fmtFecha(fecha)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <Link 
                              href={`/ordenes/${orden.id}/resumen`} 
                              className="inline-flex items-center justify-center p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              <ArrowRight className="w-4 h-4" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginacionHistorial currentPage={page} totalPages={totalPages} totalItems={totalHistorial} />
            </>
          )
        }
      />
    </div>
  );
}
