import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { prisma } from "@/lib/prisma";
import { canViewCosts } from "@/lib/permissions";
import { nombreOrden } from "@/lib/ordenes";
import { calcularPagoLote } from "@/lib/talleres";
import {
  formatFechaIsoColombia,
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
        empresa: { select: { nombre: true, estadoCuenta: true } },
      },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (dbUser.empresa.estadoCuenta === "SUSPENDIDA") {
      return NextResponse.json(
        { error: "Tu cuenta se encuentra suspendida temporalmente." },
        { status: 403 }
      );
    }

    if (!canViewCosts(dbUser.rol)) {
      return NextResponse.json(
        { error: "No tienes permiso para exportar pagos a talleres." },
        { status: 403 }
      );
    }

    const tallerId = (req.nextUrl.searchParams.get("tallerId") || "").trim();
    const soloPendientes = req.nextUrl.searchParams.get("soloPendientes") === "1";
    const mesParam = parseInt(req.nextUrl.searchParams.get("mes") || "");
    const anioParam = parseInt(req.nextUrl.searchParams.get("anio") || "");
    const filtrarPeriodo =
      mesParam >= 1 && mesParam <= 12 && anioParam >= 2000 && anioParam <= 2100;

    const rangoFecha = filtrarPeriodo
      ? (() => {
          const { inicioMes, finMes } = getRangoMesColombia(anioParam, mesParam);
          return { gte: inicioMes, lt: finMes };
        })()
      : undefined;

    const asignaciones = await prisma.asignacion.findMany({
      where: {
        empresaId: dbUser.empresaId,
        ...(tallerId ? { tallerId } : {}),
        ...(rangoFecha ? { fechaEnvio: rangoFecha } : {}),
      },
      select: {
        id: true,
        tallerId: true,
        cantidadAsignada: true,
        precioUnitario: true,
        mermas: true,
        descuentoReproceso: true,
        estadoLote: true,
        estadoPago: true,
        fechaEnvio: true,
        fechaEntregaEsperada: true,
        taller: { select: { nombre: true, telefono: true } },
        abonos: {
          select: { fecha: true, monto: true, nota: true },
          orderBy: { fecha: "desc" },
        },
        orden: {
          select: {
            consecutivo: true,
            referencia: { select: { codigo: true, nombrePrenda: true } },
            cliente: { select: { nombre: true } },
          },
        },
      },
      orderBy: [{ taller: { nombre: "asc" } }, { fechaEnvio: "desc" }],
    });

    const resumenMap = new Map<
      string,
      {
        taller: string;
        telefono: string;
        lotes: number;
        unidadesPagables: number;
        mermas: number;
        totalNeto: number;
        totalAbonado: number;
        saldoPendiente: number;
      }
    >();

    const detalleLotes: {
      taller: string;
      orden: string;
      prenda: string;
      cliente: string;
      fechaEnvio: string;
      fechaEntregaEsperada: string;
      estadoLote: string;
      cantidadAsignada: number;
      mermas: number;
      unidadesPagables: number;
      precioUnitario: number;
      descuentoReproceso: number;
      totalNeto: number;
      totalAbonado: number;
      saldoPendiente: number;
      estadoPago: string;
    }[] = [];

    const historialAbonos: {
      fecha: string;
      taller: string;
      orden: string;
      monto: number;
      nota: string;
    }[] = [];

    for (const a of asignaciones) {
      const pago = calcularPagoLote(a);
      if (soloPendientes && pago.saldoPendiente <= 0.01) continue;

      const ordenLabel = nombreOrden(a.orden);
      const mermas = a.mermas || 0;
      const pagado =
        (pago.totalNeto > 0 && pago.saldoPendiente <= 0.01) ||
        a.estadoPago === "PAGADO";

      detalleLotes.push({
        taller: a.taller.nombre,
        orden: ordenLabel,
        prenda: a.orden.referencia.nombrePrenda || "",
        cliente: a.orden.cliente.nombre,
        fechaEnvio: fmtFechaIsoDate(a.fechaEnvio),
        fechaEntregaEsperada: a.fechaEntregaEsperada
          ? fmtFechaIsoDate(a.fechaEntregaEsperada)
          : "Sin fecha",
        estadoLote: a.estadoLote === "ENTREGADO" ? "Recibido" : "En taller",
        cantidadAsignada: a.cantidadAsignada,
        mermas,
        unidadesPagables: pago.unidadesPagables,
        precioUnitario: Math.round(a.precioUnitario),
        descuentoReproceso: Math.round(pago.descuento),
        totalNeto: Math.round(pago.totalNeto),
        totalAbonado: Math.round(pago.totalAbonado),
        saldoPendiente: Math.round(pago.saldoPendiente),
        estadoPago:
          pago.totalNeto === 0
            ? "Sin cobro"
            : pagado
            ? "Pagado"
            : pago.totalAbonado > 0
            ? "Abonado"
            : "Pendiente",
      });

      const curr = resumenMap.get(a.tallerId) || {
        taller: a.taller.nombre,
        telefono: a.taller.telefono || "",
        lotes: 0,
        unidadesPagables: 0,
        mermas: 0,
        totalNeto: 0,
        totalAbonado: 0,
        saldoPendiente: 0,
      };
      curr.lotes += 1;
      curr.unidadesPagables += pago.unidadesPagables;
      curr.mermas += mermas;
      curr.totalNeto += Math.round(pago.totalNeto);
      curr.totalAbonado += Math.round(pago.totalAbonado);
      curr.saldoPendiente += Math.round(pago.saldoPendiente);
      resumenMap.set(a.tallerId, curr);

      for (const ab of a.abonos) {
        historialAbonos.push({
          fecha: fmtFechaIsoDate(ab.fecha),
          taller: a.taller.nombre,
          orden: ordenLabel,
          monto: Math.round(ab.monto),
          nota: ab.nota || "",
        });
      }
    }

    historialAbonos.sort((a, b) => b.fecha.localeCompare(a.fecha));

    return NextResponse.json({
      empresaNombre: dbUser.empresa.nombre,
      resumenTalleres: Array.from(resumenMap.values()),
      detalleLotes,
      historialAbonos,
    });
  } catch (err) {
    console.error("Error exportando pagos de talleres:", err);
    return NextResponse.json(
      { error: "No se pudo generar el reporte de pagos." },
      { status: 500 }
    );
  }
}
