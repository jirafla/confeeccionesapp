import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { prisma } from "@/lib/prisma";
import { canViewCosts } from "@/lib/permissions";
import {
  calcularResumenCostosOrden,
  nombreOrden,
  parseInsumos,
  parseTelas,
} from "@/lib/ordenes";
import { calcularPagoLote } from "@/lib/talleres";

const fmtFechaIsoDate = (d: Date | null | undefined) =>
  d ? d.toISOString().split("T")[0] : "";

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
        empresa: { select: { nombre: true } },
      },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const mostrarPrecios = canViewCosts(dbUser.rol);

    const ahora = new Date();
    const mesParam = parseInt(req.nextUrl.searchParams.get("mes") || "");
    const anioParam = parseInt(req.nextUrl.searchParams.get("anio") || "");
    const mes = mesParam >= 1 && mesParam <= 12 ? mesParam : ahora.getMonth() + 1;
    const anio = anioParam >= 2000 && anioParam <= 2100 ? anioParam : ahora.getFullYear();

    const inicioMes = new Date(anio, mes - 1, 1, 0, 0, 0, 0);
    const finMes = new Date(anio, mes, 1, 0, 0, 0, 0);

    const [ordenesEntregadas, lotesActivosRaw, ordenesEnCorteCount] = await Promise.all([
      prisma.ordenProduccion.findMany({
        where: {
          empresaId: dbUser.empresaId,
          estado: "ENTREGADO",
          OR: [
            { fechaEntregado: { gte: inicioMes, lt: finMes } },
            { fechaEntregado: null, updatedAt: { gte: inicioMes, lt: finMes } },
          ],
        },
        include: {
          cliente: true,
          referencia: true,
          entregas: true,
          asignaciones: {
            include: {
              taller: true,
              abonos: true,
            },
          },
        },
        orderBy: { fechaEntregado: "desc" },
      }),
      prisma.asignacion.findMany({
        where: {
          empresaId: dbUser.empresaId,
          estadoLote: "ASIGNADO",
          orden: { estado: { not: "ENTREGADO" } },
        },
        include: {
          taller: true,
          abonos: true,
          orden: {
            include: {
              referencia: true,
              cliente: true,
            },
          },
        },
        orderBy: { fechaEntregaEsperada: "asc" },
      }),
      prisma.ordenProduccion.count({
        where: {
          empresaId: dbUser.empresaId,
          estado: "CORTE",
        },
      }),
    ]);

    let sumaInversion = 0;
    let sumaIngreso = 0;
    let sumaUtilidad = 0;

    const entregadas = ordenesEntregadas.map((o) => {
      const buenas = o.asignaciones.reduce((s, a) => s + (a.cantidadBuena || 0), 0);
      const reprocesos = o.asignaciones.reduce((s, a) => s + (a.reprocesos || 0), 0);
      const mermas = o.asignaciones.reduce((s, a) => s + (a.mermas || 0), 0);
      const despachadasCliente = o.entregas.reduce((s, e) => s + e.cantidad, 0);
      const talleres = Array.from(new Set(o.asignaciones.map((a) => a.taller.nombre))).join(", ");
      const fechaEntregado = o.fechaEntregado || o.updatedAt;

      const baseRow = {
        orden: nombreOrden(o),
        referencia: o.referencia.codigo,
        prenda: o.referencia.nombrePrenda || "",
        cliente: o.cliente.nombre,
        talleres: talleres || "Sin talleres",
        fechaCreacion: fmtFechaIsoDate(o.createdAt),
        fechaEntregado: fmtFechaIsoDate(fechaEntregado),
        cantidadPedida: o.cantidadTotal,
        prendasBuenas: buenas,
        reprocesos,
        mermas,
        despachadasCliente: despachadasCliente > 0 ? despachadasCliente : buenas,
      };

      if (!mostrarPrecios) return baseRow;

      const costoCorteTotal = (o.precioCorte || 0) * o.cantidadTotal;
      const costoConfeccionTotal = o.asignaciones.reduce(
        (s, a) => s + calcularPagoLote(a).totalNeto,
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

      sumaInversion += resumenCostos.costoTotalProduccion;
      sumaIngreso += resumenCostos.ingresoTotal;
      sumaUtilidad += resumenCostos.utilidadTotal;

      return {
        ...baseRow,
        costoCorteTotal: Math.round(costoCorteTotal),
        costoConfeccionTotal: Math.round(costoConfeccionTotal),
        costoMaterialesTotal: Math.round(resumenCostos.costoTotalMateriales),
        costoUnitarioTotal: Math.round(resumenCostos.unitarioTotal),
        costoProduccionTotal: Math.round(resumenCostos.costoTotalProduccion),
        precioVentaUnitario: Math.round(resumenCostos.precioVenta),
        margenPorcentaje:
          resumenCostos.precioVenta > 0
            ? Number(resumenCostos.margenPorcentaje.toFixed(1))
            : null,
        utilidadTotal:
          resumenCostos.precioVenta > 0
            ? Math.round(resumenCostos.utilidadTotal)
            : null,
      };
    });

    const lotesActivos = lotesActivosRaw.map((l) => {
      const baseRow = {
        orden: nombreOrden(l.orden),
        prenda: l.orden.referencia.nombrePrenda || "",
        taller: l.taller.nombre,
        cliente: l.orden.cliente.nombre,
        cantidadAsignada: l.cantidadAsignada,
        colores: l.coloresAsignados || "",
        fechaEnvio: fmtFechaIsoDate(l.fechaEnvio),
        fechaEntregaEsperada: l.fechaEntregaEsperada
          ? fmtFechaIsoDate(l.fechaEntregaEsperada)
          : "Sin fecha",
        esReproceso: l.esReproceso ? "Sí" : "No",
      };

      if (!mostrarPrecios) return baseRow;

      const pago = calcularPagoLote(l);
      return {
        ...baseRow,
        precioUnitario: Math.round(l.precioUnitario),
        totalNeto: Math.round(pago.totalNeto),
        totalAbonado: Math.round(pago.totalAbonado),
        saldoPendiente: Math.round(pago.saldoPendiente),
      };
    });

    const totalBuenasMes = entregadas.reduce((s, e) => s + e.prendasBuenas, 0);
    const totalMermasMes = entregadas.reduce((s, e) => s + e.mermas, 0);
    const totalPrendasActivas = lotesActivos.reduce((s, l) => s + l.cantidadAsignada, 0);

    return NextResponse.json({
      empresaNombre: dbUser.empresa.nombre,
      mes,
      anio,
      mostrarPrecios,
      resumen: {
        ordenesEntregadas: entregadas.length,
        prendasBuenasMes: totalBuenasMes,
        mermasMes: totalMermasMes,
        ordenesEnCorte: ordenesEnCorteCount,
        lotesActivosTalleres: lotesActivos.length,
        prendasActivasTalleres: totalPrendasActivas,
        ...(mostrarPrecios
          ? {
              inversionTotalMes: Math.round(sumaInversion),
              ingresoTotalMes: Math.round(sumaIngreso),
              utilidadTotalMes: Math.round(sumaUtilidad),
            }
          : {}),
      },
      entregadas,
      lotesActivos,
    });
  } catch (err) {
    console.error("Error exportando producción:", err);
    return NextResponse.json(
      { error: "No se pudo generar el reporte de producción." },
      { status: 500 }
    );
  }
}
