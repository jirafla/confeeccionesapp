import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { canDelete, canViewCosts } from "@/lib/permissions";
import { getPlanEfectivo } from "@/lib/planes";
import FinanzasUpgradeView from "@/components/FinanzasUpgradeView";
import { prisma } from "@/lib/prisma";
import {
  calcularResumenCostosOrden,
  nombreOrden,
  parseInsumos,
  parseTelas,
} from "@/lib/ordenes";
import { calcularPagoLote } from "@/lib/talleres";
import { calcularCobroOrden, CATEGORIAS_GASTO } from "@/lib/finanzas";
import {
  bucketKeyColombia,
  getFechaPartsColombia,
  getRangoMesColombia,
} from "@/lib/dates";
import FiltroPeriodoDashboard from "@/components/FiltroPeriodoDashboard";
import ExportarFinanzasExcelButton from "@/components/ExportarFinanzasExcelButton";
import FinanzasClient, {
  GastoOperativoItem,
  LoteCuentaPagarItem,
  OrdenFinanzasItem,
} from "./FinanzasClient";
import NuevoGastoModal from "./NuevoGastoModal";

const NOMBRES_MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const MESES_CORTOS = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

const bucketKey = bucketKeyColombia;

export default async function FinanzasPage(props: {
  searchParams: Promise<{ mes?: string; anio?: string; tab?: string }>;
}) {
  const [{ user, empresa }, searchParams] = await Promise.all([
    requireAuth(),
    props.searchParams,
  ]);
  if (!canViewCosts(user.rol)) {
    redirect("/");
  }

  const planInfo = getPlanEfectivo(empresa);
  if (planInfo.planEfectivo !== "PREMIUM") {
    return (
      <FinanzasUpgradeView
        empresaNombre={empresa.nombre}
        empresaId={empresa.id}
        estaVencido={planInfo.estaVencido}
      />
    );
  }

  const permiteEliminar = canDelete(user.rol);

  const ahora = new Date();
  const { year: anioActual, month: mesActual } = getFechaPartsColombia(ahora);

  const mesParsed = parseInt(searchParams.mes || "");
  const anioParsed = parseInt(searchParams.anio || "");

  const mesSeleccionado =
    mesParsed >= 1 && mesParsed <= 12 ? mesParsed : mesActual;
  const anioSeleccionado =
    anioParsed >= 2000 && anioParsed <= 2100 ? anioParsed : anioActual;

  const { inicioMes, finMes } = getRangoMesColombia(anioSeleccionado, mesSeleccionado);
  const inicio6Meses = new Date(
    Date.UTC(anioSeleccionado, mesSeleccionado - 6, 1, 5, 0, 0, 0)
  );
  const nombrePeriodo = `${NOMBRES_MESES[mesSeleccionado - 1]} ${anioSeleccionado}`;

  const [ordenes, gastos6Meses, cobros6Meses, abonos6Meses] = await Promise.all([
    prisma.ordenProduccion.findMany({
      where: { empresaId: empresa.id },
      select: {
        id: true,
        consecutivo: true,
        estado: true,
        cantidadTotal: true,
        precioCorte: true,
        precioVentaUnitario: true,
        costosMateriales: true,
        clienteId: true,
        createdAt: true,
        updatedAt: true,
        fechaEntregado: true,
        cliente: { select: { nombre: true } },
        referencia: {
          select: {
            codigo: true,
            nombrePrenda: true,
            telasDetalles: true,
            insumosDetalles: true,
          },
        },
        cobros: {
          select: { id: true, monto: true, fecha: true, metodo: true, nota: true },
          orderBy: { fecha: "desc" },
        },
        asignaciones: {
          select: {
            id: true,
            tallerId: true,
            cantidadAsignada: true,
            cantidadBuena: true,
            precioUnitario: true,
            mermas: true,
            descuentoReproceso: true,
            fechaEnvio: true,
            estadoLote: true,
            estadoPago: true,
            esReproceso: true,
            taller: { select: { nombre: true } },
            abonos: {
              select: { id: true, monto: true, fecha: true, nota: true },
              orderBy: { fecha: "desc" },
            },
          },
          orderBy: { fechaEnvio: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.gastoOperativo.findMany({
      where: {
        empresaId: empresa.id,
        fecha: { gte: inicio6Meses, lt: finMes },
      },
      select: {
        id: true,
        concepto: true,
        categoria: true,
        monto: true,
        fecha: true,
        nota: true,
      },
      orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
    }),
    prisma.cobroCliente.findMany({
      where: {
        empresaId: empresa.id,
        fecha: { gte: inicio6Meses, lt: finMes },
      },
      select: { monto: true, fecha: true },
    }),
    prisma.abono.findMany({
      where: {
        asignacion: { empresaId: empresa.id },
        fecha: { gte: inicio6Meses, lt: finMes },
      },
      select: { monto: true, fecha: true },
    }),
  ]);

  // Buckets últimos 6 meses
  const bucketsMap = new Map<
    string,
    { name: string; ingresos: number; egresos: number }
  >();
  for (let offset = 5; offset >= 0; offset--) {
    const fechaMes = new Date(
      Date.UTC(anioSeleccionado, mesSeleccionado - 1 - offset, 1, 12, 0, 0)
    );
    const { year: y, month: m } = getFechaPartsColombia(fechaMes);
    const label =
      y === anioSeleccionado
        ? MESES_CORTOS[m - 1]
        : `${MESES_CORTOS[m - 1]} '${String(y).slice(-2)}`;
    bucketsMap.set(`${y}-${m}`, { name: label, ingresos: 0, egresos: 0 });
  }

  let ingresosCobradosMes = 0;
  for (const c of cobros6Meses) {
    const b = bucketsMap.get(bucketKey(c.fecha));
    if (b) b.ingresos += c.monto;
    if (c.fecha >= inicioMes && c.fecha < finMes) {
      ingresosCobradosMes += c.monto;
    }
  }

  let pagosTalleresMes = 0;
  for (const a of abonos6Meses) {
    const b = bucketsMap.get(bucketKey(a.fecha));
    if (b) b.egresos += a.monto;
    if (a.fecha >= inicioMes && a.fecha < finMes) {
      pagosTalleresMes += a.monto;
    }
  }

  const gastosMesRaw = gastos6Meses.filter((g) => {
    const b = bucketsMap.get(bucketKey(g.fecha));
    if (b) b.egresos += g.monto;
    return g.fecha >= inicioMes && g.fecha < finMes;
  });

  const gastosOperativosMes = gastosMesRaw.reduce((s, g) => s + g.monto, 0);
  const balanceCajaMes =
    ingresosCobradosMes - pagosTalleresMes - gastosOperativosMes;
  const margenCajaPct =
    ingresosCobradosMes > 0
      ? Math.round((balanceCajaMes / ingresosCobradosMes) * 100)
      : null;

  const flujo6Meses = Array.from(bucketsMap.values()).map((b) => ({
    name: b.name,
    ingresos: Math.round(b.ingresos),
    egresos: Math.round(b.egresos),
  }));

  const distribucionEgresosMes: { name: string; value: number; fill: string }[] =
    [];
  if (pagosTalleresMes > 0) {
    distribucionEgresosMes.push({
      name: "Pagos a Talleres",
      value: Math.round(pagosTalleresMes),
      fill: "#2563eb",
    });
  }
  for (const cat of CATEGORIAS_GASTO) {
    const sub = gastosMesRaw
      .filter((g) => g.categoria === cat.id)
      .reduce((s, g) => s + g.monto, 0);
    if (sub > 0) {
      distribucionEgresosMes.push({
        name: cat.label,
        value: Math.round(sub),
        fill: cat.color,
      });
    }
  }

  let totalPorCobrarClientes = 0;
  let ordenesConSaldoCount = 0;
  let totalPorPagarTalleres = 0;
  let lotesConSaldoCount = 0;
  const talleresConSaldoIds = new Set<string>();

  let ventasEntregadasMes = 0;
  let costoProduccionEntregadasMes = 0;
  let ordenesEntregadasMesCount = 0;
  let ordenesEntregadasSinPrecioCount = 0;

  const ordenesFinanzas: OrdenFinanzasItem[] = [];
  const lotesPorPagar: LoteCuentaPagarItem[] = [];

  for (const o of ordenes) {
    const buenas = o.asignaciones.reduce(
      (sum, a) => sum + (a.cantidadBuena || 0),
      0
    );
    const cobro = calcularCobroOrden({
      estado: o.estado,
      cantidadTotal: o.cantidadTotal,
      cantidadBuenas: buenas,
      precioVentaUnitario: o.precioVentaUnitario,
      costosMateriales: o.costosMateriales,
      cobros: o.cobros,
    });

    if (cobro.saldoPorCobrar > 0.01) {
      totalPorCobrarClientes += cobro.saldoPorCobrar;
      ordenesConSaldoCount += 1;
    }

    const creadaEnMes = o.createdAt >= inicioMes && o.createdAt < finMes;
    const fechaEntRef = o.fechaEntregado || o.updatedAt;
    const entregadaEnMes =
      o.estado === "ENTREGADO" && fechaEntRef >= inicioMes && fechaEntRef < finMes;
    const cobradaEnMes = o.cobros.some(
      (c) => c.fecha >= inicioMes && c.fecha < finMes
    );

    if (entregadaEnMes) {
      ordenesEntregadasMesCount += 1;
      ventasEntregadasMes += cobro.valorVentaTotal;
      if (cobro.precioUnitario <= 0) {
        ordenesEntregadasSinPrecioCount += 1;
      }

      const costoCorteTotal = (o.precioCorte || 0) * o.cantidadTotal;
      const costoConfeccionTotal = o.asignaciones.reduce(
        (sum, a) => sum + calcularPagoLote(a).totalNeto,
        0
      );
      const resumenCostos = calcularResumenCostosOrden({
        telas: parseTelas(o.referencia.telasDetalles),
        insumos: parseInsumos(o.referencia.insumosDetalles),
        costoCorteTotal,
        costoConfeccionTotal,
        cantidadBuenas: buenas,
        costosMaterialesRaw: o.costosMateriales,
      });
      costoProduccionEntregadasMes += resumenCostos.costoTotalProduccion;
    }

    ordenesFinanzas.push({
      id: o.id,
      nombre: nombreOrden(o),
      prendaNombre: o.referencia.nombrePrenda || null,
      referenciaCodigo: o.referencia.codigo,
      clienteId: o.clienteId,
      clienteNombre: o.cliente.nombre,
      estadoOrden: o.estado,
      cantidadTotal: o.cantidadTotal,
      cantidadBuenas: buenas,
      unidadesFacturables: cobro.unidadesFacturables,
      precioUnitario: cobro.precioUnitario,
      valorVentaTotal: cobro.valorVentaTotal,
      totalCobrado: cobro.totalCobrado,
      saldoPorCobrar: cobro.saldoPorCobrar,
      estadoCobro: cobro.estadoCobro,
      enPeriodoSeleccionado: creadaEnMes || entregadaEnMes || cobradaEnMes,
      cobros: o.cobros.map((c) => ({
        id: c.id,
        monto: c.monto,
        fecha: c.fecha.toISOString(),
        metodo: c.metodo,
        nota: c.nota,
      })),
    });

    for (const a of o.asignaciones) {
      const pago = calcularPagoLote(a);
      if (pago.saldoPendiente > 0.01) {
        totalPorPagarTalleres += pago.saldoPendiente;
        lotesConSaldoCount += 1;
        talleresConSaldoIds.add(a.tallerId);
      }

      if (pago.totalNeto > 0 || a.abonos.length > 0) {
        lotesPorPagar.push({
          id: a.id,
          ordenId: o.id,
          ordenNombre: nombreOrden(o),
          prendaNombre: o.referencia.nombrePrenda || null,
          clienteNombre: o.cliente.nombre,
          tallerId: a.tallerId,
          tallerNombre: a.taller.nombre,
          fechaEnvioIso: a.fechaEnvio.toISOString(),
          estadoLote: a.estadoLote,
          esReproceso: Boolean(a.esReproceso),
          unidadesPagables: pago.unidadesPagables,
          totalNeto: pago.totalNeto,
          totalAbonado: pago.totalAbonado,
          saldoPendiente: pago.saldoPendiente,
          estadoPago: a.estadoPago,
          abonos: a.abonos.map((ab) => ({
            id: ab.id,
            monto: ab.monto,
            fecha: ab.fecha.toISOString(),
            nota: ab.nota,
          })),
        });
      }
    }
  }

  lotesPorPagar.sort((a, b) => {
    const aPend = a.saldoPendiente > 0.01 ? 1 : 0;
    const bPend = b.saldoPendiente > 0.01 ? 1 : 0;
    if (aPend !== bPend) return bPend - aPend;
    if (aPend === 1 && Math.abs(b.saldoPendiente - a.saldoPendiente) > 0.01) {
      return b.saldoPendiente - a.saldoPendiente;
    }
    return b.fechaEnvioIso.localeCompare(a.fechaEnvioIso);
  });

  const gastosMes: GastoOperativoItem[] = gastosMesRaw.map((g) => ({
    id: g.id,
    concepto: g.concepto,
    categoria: g.categoria,
    monto: g.monto,
    fechaIso: g.fecha.toISOString(),
    nota: g.nota,
  }));

  const utilidadBrutaMes = ventasEntregadasMes - costoProduccionEntregadasMes;
  const margenBrutoPct =
    ventasEntregadasMes > 0
      ? Math.round((utilidadBrutaMes / ventasEntregadasMes) * 1000) / 10
      : null;

  const tabRaw = (searchParams.tab || "").toLowerCase();
  const initialTab =
    tabRaw === "cobros"
      ? "COBROS"
      : tabRaw === "pagos"
      ? "PAGOS"
      : tabRaw === "gastos"
      ? "GASTOS"
      : "RESUMEN";

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-500">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight truncate">
            Finanzas
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5 line-clamp-2 leading-snug">
            Flujo de caja, cobros a clientes, cuentas por pagar y gastos de{" "}
            {nombrePeriodo}.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ExportarFinanzasExcelButton
            mesSeleccionado={mesSeleccionado}
            anioSeleccionado={anioSeleccionado}
            nombrePeriodo={nombrePeriodo}
          />
          <NuevoGastoModal compact />
        </div>
      </div>

      {/* FILTRO DE PERÍODO */}
      <FiltroPeriodoDashboard
        mesSeleccionado={mesSeleccionado}
        anioSeleccionado={anioSeleccionado}
        mesActual={mesActual}
        anioActual={anioActual}
        title="Período Financiero"
        subtitle="(Filtra ingresos, gastos, gráficos y resumen mensual)"
      />

      {/* CONTENIDO PRINCIPAL */}
      <FinanzasClient
        initialTab={initialTab}
        nombrePeriodo={nombrePeriodo}
        permiteEliminar={permiteEliminar}
        resumen={{
          ingresosCobradosMes,
          pagosTalleresMes,
          gastosOperativosMes,
          balanceCajaMes,
          margenCajaPct,
          totalPorCobrarClientes,
          ordenesConSaldoCount,
          totalPorPagarTalleres,
          lotesConSaldoCount,
          talleresConSaldoCount: talleresConSaldoIds.size,
          ventasEntregadasMes,
          costoProduccionEntregadasMes,
          utilidadBrutaMes,
          margenBrutoPct,
          ordenesEntregadasMesCount,
          ordenesEntregadasSinPrecioCount,
        }}
        flujo6Meses={flujo6Meses}
        distribucionEgresosMes={distribucionEgresosMes}
        ordenesFinanzas={ordenesFinanzas}
        lotesPorPagar={lotesPorPagar}
        gastosMes={gastosMes}
      />
    </div>
  );
}
