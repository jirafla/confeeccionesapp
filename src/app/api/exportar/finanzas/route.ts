import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { prisma } from "@/lib/prisma";
import { canViewCosts } from "@/lib/permissions";
import { verificarAccesoFinanzas } from "@/lib/plan-guard";
import {
  calcularResumenCostosOrden,
  estadoOrden,
  nombreOrden,
  parseInsumos,
  parseTelas,
} from "@/lib/ordenes";
import { calcularPagoLote } from "@/lib/talleres";
import {
  calcularCobroOrden,
  getCategoriaGastoInfo,
  getMetodoPagoLabel,
} from "@/lib/finanzas";
import {
  formatFechaIsoColombia,
  getFechaPartsColombia,
  getRangoMesColombia,
} from "@/lib/dates";

const fmtFechaIsoDate = formatFechaIsoColombia;

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const dbUser = await prisma.usuario.findUnique({
      where: { id: user.id },
      select: {
        empresaId: true,
        rol: true,
        empresa: {
          select: {
            nombre: true,
            plan: true,
            planCiclo: true,
            estadoCuenta: true,
            planActivadoEn: true,
            planVenceEn: true,
          },
        },
      },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (!canViewCosts(dbUser.rol)) {
      return NextResponse.json(
        { error: "No tienes permiso para exportar el reporte financiero." },
        { status: 403 }
      );
    }

    const accesoPlan = verificarAccesoFinanzas(dbUser.empresa);
    if (!accesoPlan.permitido) {
      return NextResponse.json(
        { error: accesoPlan.error || "Módulo exclusivo del Plan Premium." },
        { status: 403 }
      );
    }

    const { year: anioActual, month: mesActual } = getFechaPartsColombia();
    const mesParam = parseInt(req.nextUrl.searchParams.get("mes") || "");
    const anioParam = parseInt(req.nextUrl.searchParams.get("anio") || "");
    const mes = mesParam >= 1 && mesParam <= 12 ? mesParam : mesActual;
    const anio =
      anioParam >= 2000 && anioParam <= 2100 ? anioParam : anioActual;

    const { inicioMes, finMes } = getRangoMesColombia(anio, mes);

    const [ordenes, gastosMes, cobrosMes, abonosMes] = await Promise.all([
      prisma.ordenProduccion.findMany({
        where: { empresaId: dbUser.empresaId },
        select: {
          consecutivo: true,
          estado: true,
          cantidadTotal: true,
          precioCorte: true,
          precioVentaUnitario: true,
          costosMateriales: true,
          fechaEntregado: true,
          updatedAt: true,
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
            select: { monto: true, fecha: true },
            orderBy: { fecha: "desc" },
          },
          asignaciones: {
            select: {
              cantidadAsignada: true,
              cantidadBuena: true,
              precioUnitario: true,
              mermas: true,
              descuentoReproceso: true,
              fechaEnvio: true,
              estadoLote: true,
              taller: { select: { nombre: true } },
              abonos: { select: { monto: true, fecha: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.gastoOperativo.findMany({
        where: {
          empresaId: dbUser.empresaId,
          fecha: { gte: inicioMes, lt: finMes },
        },
        select: { fecha: true, concepto: true, categoria: true, monto: true, nota: true },
        orderBy: { fecha: "desc" },
      }),
      prisma.cobroCliente.findMany({
        where: {
          empresaId: dbUser.empresaId,
          fecha: { gte: inicioMes, lt: finMes },
        },
        select: {
          fecha: true,
          metodo: true,
          monto: true,
          nota: true,
          orden: {
            select: {
              consecutivo: true,
              cliente: { select: { nombre: true } },
              referencia: { select: { codigo: true } },
            },
          },
        },
        orderBy: { fecha: "desc" },
      }),
      prisma.abono.findMany({
        where: {
          asignacion: { empresaId: dbUser.empresaId },
          fecha: { gte: inicioMes, lt: finMes },
        },
        select: { monto: true },
      }),
    ]);

    const ingresosCobradosMes = cobrosMes.reduce((s, c) => s + c.monto, 0);
    const pagosTalleresMes = abonosMes.reduce((s, a) => s + a.monto, 0);
    const gastosOperativosMes = gastosMes.reduce((s, g) => s + g.monto, 0);
    const balanceCajaMes =
      ingresosCobradosMes - pagosTalleresMes - gastosOperativosMes;

    let ventasEntregadasMes = 0;
    let costoProduccionEntregadasMes = 0;
    let totalPorCobrarClientes = 0;
    let totalPorPagarTalleres = 0;

    const ventasCobros: {
      orden: string;
      prenda: string;
      cliente: string;
      estado: string;
      unidadesFacturables: number;
      precioUnitario: number;
      valorVentaTotal: number;
      totalCobrado: number;
      saldoPorCobrar: number;
      estadoCobro: string;
    }[] = [];

    const pagosTalleres: {
      taller: string;
      orden: string;
      cliente: string;
      fechaEnvio: string;
      estadoLote: string;
      unidadesPagables: number;
      totalNeto: number;
      totalAbonado: number;
      saldoPendiente: number;
    }[] = [];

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

      totalPorCobrarClientes += cobro.saldoPorCobrar;

      if (cobro.precioUnitario > 0 || cobro.totalCobrado > 0) {
        ventasCobros.push({
          orden: nombreOrden(o),
          prenda: o.referencia.nombrePrenda || o.referencia.codigo,
          cliente: o.cliente.nombre,
          estado: estadoOrden(o.estado).label,
          unidadesFacturables: cobro.unidadesFacturables,
          precioUnitario: Math.round(cobro.precioUnitario),
          valorVentaTotal: Math.round(cobro.valorVentaTotal),
          totalCobrado: Math.round(cobro.totalCobrado),
          saldoPorCobrar: Math.round(cobro.saldoPorCobrar),
          estadoCobro:
            cobro.estadoCobro === "COBRADO"
              ? "Cobrado"
              : cobro.estadoCobro === "ABONADO"
              ? "Abonado"
              : cobro.estadoCobro === "ANTICIPO"
              ? "Anticipo"
              : "Pendiente",
        });
      }

      const fechaEntRef = o.fechaEntregado || o.updatedAt;
      if (o.estado === "ENTREGADO" && fechaEntRef >= inicioMes && fechaEntRef < finMes) {
        ventasEntregadasMes += cobro.valorVentaTotal;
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

      for (const a of o.asignaciones) {
        const pago = calcularPagoLote(a);
        totalPorPagarTalleres += pago.saldoPendiente;

        const enviadoEnMes = a.fechaEnvio >= inicioMes && a.fechaEnvio < finMes;
        const tieneAbonoMes = a.abonos.some(
          (ab) => ab.fecha >= inicioMes && ab.fecha < finMes
        );

        if (pago.saldoPendiente > 0.01 || enviadoEnMes || tieneAbonoMes) {
          pagosTalleres.push({
            taller: a.taller.nombre,
            orden: nombreOrden(o),
            cliente: o.cliente.nombre,
            fechaEnvio: fmtFechaIsoDate(a.fechaEnvio),
            estadoLote: a.estadoLote === "ENTREGADO" ? "Recibido" : "En taller",
            unidadesPagables: pago.unidadesPagables,
            totalNeto: Math.round(pago.totalNeto),
            totalAbonado: Math.round(pago.totalAbonado),
            saldoPendiente: Math.round(pago.saldoPendiente),
          });
        }
      }
    }

    const utilidadBrutaMes = ventasEntregadasMes - costoProduccionEntregadasMes;

    return NextResponse.json({
      empresaNombre: dbUser.empresa.nombre,
      mes,
      anio,
      resumenFinanciero: {
        ingresosCobradosMes: Math.round(ingresosCobradosMes),
        ventasEntregadasMes: Math.round(ventasEntregadasMes),
        costoProduccionEntregadasMes: Math.round(costoProduccionEntregadasMes),
        utilidadBrutaMes: Math.round(utilidadBrutaMes),
        pagosTalleresMes: Math.round(pagosTalleresMes),
        gastosOperativosMes: Math.round(gastosOperativosMes),
        balanceCajaMes: Math.round(balanceCajaMes),
        totalPorCobrarClientes: Math.round(totalPorCobrarClientes),
        totalPorPagarTalleres: Math.round(totalPorPagarTalleres),
      },
      ventasCobros,
      historialCobrosMes: cobrosMes.map((c) => ({
        fecha: fmtFechaIsoDate(c.fecha),
        orden: nombreOrden(c.orden),
        cliente: c.orden.cliente.nombre,
        metodo: getMetodoPagoLabel(c.metodo) || "Sin especificar",
        monto: Math.round(c.monto),
        nota: c.nota || "",
      })),
      pagosTalleres,
      gastosOperativosMes: gastosMes.map((g) => ({
        fecha: fmtFechaIsoDate(g.fecha),
        concepto: g.concepto,
        categoria: getCategoriaGastoInfo(g.categoria).label,
        monto: Math.round(g.monto),
        nota: g.nota || "",
      })),
    });
  } catch (err) {
    console.error("Error exportando finanzas:", err);
    return NextResponse.json(
      { error: "No se pudo generar el reporte financiero." },
      { status: 500 }
    );
  }
}
