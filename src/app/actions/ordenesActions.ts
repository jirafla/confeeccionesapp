"use server";

import { Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  verificarEstadoCuentaActivo,
  verificarLimiteCreacion,
} from "@/lib/plan-guard";
import { canDelete, canViewCosts } from "@/lib/permissions";
import { parseCostosMateriales } from "@/lib/ordenes";
import { parseFechaInputColombia } from "@/lib/dates";
import {
  PLAN_FREE_LIMITS,
  UPGRADE_COPY_BY_RECURSO,
  getRangoMesActual,
} from "@/lib/planes";

export async function createOrden(formData: FormData) {
  const { empresa } = await requireAuth();

  const check = await verificarLimiteCreacion(empresa, "ORDEN");
  if (!check.permitido) {
    return { error: check.error };
  }

  const clienteId = ((formData.get("clienteId") as string) || "").trim();
  const referenciaId = ((formData.get("referenciaId") as string) || "").trim();
  const cantidadTotal = parseInt(formData.get("cantidadTotal") as string, 10);
  const coloresDetalles = ((formData.get("coloresDetalles") as string) || "").trim() || null;
  const insumosColores = ((formData.get("insumosColores") as string) || "").trim() || null;

  if (!clienteId || !referenciaId || isNaN(cantidadTotal) || cantidadTotal <= 0) {
    return { error: "Campos obligatorios incompletos o inválidos." };
  }

  const [referencia, cliente] = await Promise.all([
    prisma.referencia.findUnique({
      where: { id: referenciaId, empresaId: empresa.id },
      select: { id: true, codigo: true, estadoAprobacion: true },
    }),
    prisma.cliente.findUnique({
      where: { id: clienteId, empresaId: empresa.id },
      select: { id: true },
    }),
  ]);

  if (!referencia) {
    return { error: "Referencia no encontrada." };
  }
  if (!cliente) {
    return { error: "Cliente no encontrado." };
  }
  if (referencia.estadoAprobacion !== "APROBADA") {
    return {
      error: `La referencia ${referencia.codigo} no está aprobada por el cliente. Apruébala primero para poder crear una orden.`,
    };
  }

  const crearEnTransaccion = async () =>
    prisma.$transaction(async (tx) => {
      if (!check.esPremium) {
        const { inicioMes, finMes } = getRangoMesActual();
        const conteoMes = await tx.ordenProduccion.count({
          where: {
            empresaId: empresa.id,
            createdAt: { gte: inicioMes, lt: finMes },
          },
        });
        if (conteoMes >= PLAN_FREE_LIMITS.ordenesPorMes) {
          const copy = UPGRADE_COPY_BY_RECURSO.ORDEN;
          return {
            error: `${copy.mensajeLimite} Actualiza a Plan Premium (Mensual o Anual) para desbloquearlo sin límites.`,
          } as const;
        }
      }

      // Consecutivo por referencia (5370-1, 5370-2...). Se usa el máximo para no repetir números si se elimina una orden.
      const { _max } = await tx.ordenProduccion.aggregate({
        where: { referenciaId, empresaId: empresa.id },
        _max: { consecutivo: true },
      });
      const consecutivo = (_max.consecutivo ?? 0) + 1;

      const created = await tx.ordenProduccion.create({
        data: {
          clienteId,
          referenciaId,
          consecutivo,
          cantidadTotal,
          coloresDetalles,
          insumosColores,
          estado: "CORTE",
          empresaId: empresa.id,
        },
        select: { id: true },
      });

      return { id: created.id } as const;
    });

  let ordenId: string | null = null;
  for (let intento = 0; intento < 2; intento++) {
    try {
      const res = await crearEnTransaccion();
      if ("error" in res) return { error: res.error };
      ordenId = res.id;
      break;
    } catch (err) {
      if (
        intento === 0 &&
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        continue;
      }
      console.error("Error creando orden:", err);
      return { error: "No se pudo crear la orden. Intenta nuevamente." };
    }
  }

  if (!ordenId) {
    return { error: "No se pudo asignar un consecutivo único. Intenta nuevamente." };
  }

  revalidatePath("/ordenes");
  revalidatePath("/");
  redirect(`/ordenes/${ordenId}`);
}

export async function marcarOrdenEntregada(id: string) {
  const { empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  const res = await prisma.$transaction(async (tx) => {
    const orden = await tx.ordenProduccion.findUnique({
      where: { id, empresaId: empresa.id },
      include: { asignaciones: { select: { estadoLote: true } } },
    });

    if (!orden) return { error: "Orden no encontrada." };
    if (orden.estado !== "CONFECCION") {
      return { error: "Solo se pueden entregar órdenes en Confección." };
    }
    if (orden.asignaciones.length === 0) {
      return { error: "La orden no tiene lotes asignados a talleres." };
    }

    const pendientes = orden.asignaciones.filter(
      (a) => a.estadoLote !== "ENTREGADO"
    ).length;
    if (pendientes > 0) {
      return {
        error: `Hay ${pendientes} lote(s) pendientes por recibir de los talleres.`,
      };
    }

    await tx.ordenProduccion.update({
      where: { id },
      data: { estado: "ENTREGADO", fechaEntregado: new Date() },
    });
    return null;
  });

  if (res?.error) return res;

  revalidatePath(`/ordenes/${id}`);
  revalidatePath("/ordenes");
  revalidatePath("/");
}

export async function deleteOrden(id: string) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }
  if (!canDelete(user.rol)) {
    return { error: "Solo un Administrador puede eliminar órdenes." };
  }

  const res = await prisma.$transaction(async (tx) => {
    const orden = await tx.ordenProduccion.findUnique({
      where: { id, empresaId: empresa.id },
      include: { _count: { select: { asignaciones: true } } },
    });

    if (!orden) return { error: "Orden no encontrada." };
    if (orden._count.asignaciones > 0) {
      return { error: "No se puede eliminar una orden con lotes asignados." };
    }

    await tx.ordenProduccion.delete({ where: { id } });
    return null;
  });

  if (res?.error) return res;

  revalidatePath("/ordenes");
  revalidatePath("/");
  redirect("/ordenes");
}

export async function avanzarAConfeccion(formData: FormData) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  const puedeVerCostos = canViewCosts(user.rol);
  const id = ((formData.get("id") as string) || "").trim();
  const precioCorteStr = ((formData.get("precioCorte") as string) || "").trim();
  const observacionesCorteInput = ((formData.get("observacionesCorte") as string) || "").trim();
  const coloresCortados = ((formData.get("coloresCortados") as string) || "").trim();
  const cantidadTotalCortadaStr = ((formData.get("cantidadTotalCortada") as string) || "").trim();

  if (!id) return { error: "Orden inválida." };

  let precioCorteParsed: number | null = null;
  if (puedeVerCostos && precioCorteStr) {
    const val = parseFloat(precioCorteStr);
    if (!Number.isFinite(val) || val < 0) {
      return { error: "Ingresa un precio de corte válido." };
    }
    precioCorteParsed = val;
  }

  const res = await prisma.$transaction(async (tx) => {
    const orden = await tx.ordenProduccion.findUnique({
      where: { id, empresaId: empresa.id },
    });

    if (!orden) return { error: "Orden no encontrada." };
    if (orden.estado !== "CORTE") {
      return { error: "Esta orden ya no está en etapa de Corte." };
    }

    const nuevaCantidadTotal = cantidadTotalCortadaStr
      ? parseInt(cantidadTotalCortadaStr, 10)
      : orden.cantidadTotal;

    const nuevosColores = coloresCortados || orden.coloresDetalles;

    // Si hubo ajuste en las cantidades cortadas respecto al pedido inicial, dejar trazabilidad en observaciones
    let observacionesFinales = observacionesCorteInput;
    const cambioCantidades =
      (!isNaN(nuevaCantidadTotal) && nuevaCantidadTotal !== orden.cantidadTotal) ||
      (coloresCortados && coloresCortados !== (orden.coloresDetalles || "").trim());

    if (cambioCantidades) {
      const notaTrazabilidad = `[Pedido inicial: ${orden.cantidadTotal} uds (${orden.coloresDetalles || "sin detalle"}) → Real cortado: ${nuevaCantidadTotal} uds]`;
      observacionesFinales = observacionesFinales
        ? `${observacionesFinales}\n${notaTrazabilidad}`
        : notaTrazabilidad;
    }

    await tx.ordenProduccion.update({
      where: { id },
      data: {
        estado: "CONFECCION",
        cantidadTotal:
          !isNaN(nuevaCantidadTotal) && nuevaCantidadTotal > 0
            ? nuevaCantidadTotal
            : orden.cantidadTotal,
        coloresDetalles: nuevosColores,
        precioCorte: puedeVerCostos ? precioCorteParsed : null,
        observacionesCorte: observacionesFinales || null,
      },
    });
    return null;
  });

  if (res?.error) return res;

  revalidatePath(`/ordenes/${id}`);
  revalidatePath("/ordenes");
  revalidatePath("/");
}

export async function updateOrdenCorte(id: string, formData: FormData) {
  const { empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  const clienteId = ((formData.get("clienteId") as string) || "").trim();
  const cantidadTotal = parseInt(formData.get("cantidadTotal") as string, 10);
  const coloresDetalles = ((formData.get("coloresDetalles") as string) || "").trim();
  const insumosColores = ((formData.get("insumosColores") as string) || "").trim() || null;

  if (!clienteId || isNaN(cantidadTotal) || cantidadTotal <= 0 || !coloresDetalles) {
    return { error: "Completa cliente, variantes y cantidades válidas." };
  }

  const res = await prisma.$transaction(async (tx) => {
    const [orden, cliente] = await Promise.all([
      tx.ordenProduccion.findUnique({
        where: { id, empresaId: empresa.id },
        include: { _count: { select: { asignaciones: true } } },
      }),
      tx.cliente.findUnique({
        where: { id: clienteId, empresaId: empresa.id },
        select: { id: true },
      }),
    ]);

    if (!orden) return { error: "Orden no encontrada." };
    if (orden.estado !== "CORTE" || orden._count.asignaciones > 0) {
      return {
        error: "Solo se pueden editar órdenes en etapa de Corte sin lotes asignados.",
      };
    }
    if (!cliente) return { error: "Cliente no válido." };

    await tx.ordenProduccion.update({
      where: { id },
      data: {
        clienteId,
        cantidadTotal,
        coloresDetalles,
        insumosColores,
      },
    });
    return null;
  });

  if (res?.error) return res;

  revalidatePath(`/ordenes/${id}`);
  revalidatePath("/ordenes");
  revalidatePath("/");
}

export async function devolverOrdenACorte(ordenId: string) {
  const { empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  const res = await prisma.$transaction(async (tx) => {
    const orden = await tx.ordenProduccion.findUnique({
      where: { id: ordenId, empresaId: empresa.id },
      include: {
        _count: { select: { asignaciones: true, entregas: true } },
      },
    });

    if (!orden) return { error: "Orden no encontrada." };
    if (orden.estado !== "CONFECCION") {
      return { error: "Solo se pueden devolver a Corte órdenes en etapa de Confección." };
    }
    if (orden._count.asignaciones > 0 || orden._count.entregas > 0) {
      return {
        error:
          "No se puede devolver a Corte porque ya tiene talleres asignados o entregas registradas.",
      };
    }

    await tx.ordenProduccion.update({
      where: { id: ordenId },
      data: { estado: "CORTE" },
    });
    return null;
  });

  if (res?.error) return res;

  revalidatePath(`/ordenes/${ordenId}`);
  revalidatePath("/ordenes");
  revalidatePath("/");
  return { success: true };
}

export async function registrarEntregaCliente(ordenId: string, formData: FormData) {
  const { empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  const cantidad = parseInt(formData.get("cantidad") as string, 10);
  const fechaRaw = ((formData.get("fecha") as string) || "").trim();
  const nota = ((formData.get("nota") as string) || "").trim() || null;
  const cerrarOrden = formData.get("cerrarOrden") === "true";

  if (isNaN(cantidad) || cantidad <= 0) {
    return { error: "Ingresa una cantidad válida mayor a 0." };
  }

  const fechaParsed = fechaRaw ? parseFechaInputColombia(fechaRaw) : new Date();
  if (!fechaParsed) {
    return { error: "Fecha de entrega inválida." };
  }

  const res = await prisma.$transaction(async (tx) => {
    const orden = await tx.ordenProduccion.findUnique({
      where: { id: ordenId, empresaId: empresa.id },
      include: {
        asignaciones: {
          select: {
            cantidadAsignada: true,
            cantidadBuena: true,
            estadoLote: true,
            esReproceso: true,
          },
        },
        entregas: { select: { cantidad: true } },
      },
    });

    if (!orden) return { error: "Orden no encontrada." } as const;
    if (orden.estado !== "CONFECCION") {
      return {
        error: "Solo se pueden registrar entregas en órdenes en Confección.",
      } as const;
    }

    const buenas = orden.asignaciones.reduce((sum, a) => sum + (a.cantidadBuena || 0), 0);
    const yaEntregadas = orden.entregas.reduce((sum, e) => sum + e.cantidad, 0);
    const disponibles = Math.max(0, buenas - yaEntregadas);

    if (cantidad > disponibles) {
      return {
        error: `Solo hay ${disponibles} prendas listas y pendientes por entregar al cliente.`,
      } as const;
    }

    const lotesPendientes = orden.asignaciones.filter(
      (a) => a.estadoLote !== "ENTREGADO"
    ).length;
    const asignadasNoReproceso = orden.asignaciones
      .filter((a) => !a.esReproceso)
      .reduce((sum, a) => sum + a.cantidadAsignada, 0);
    const pendientesPorAsignar = Math.max(0, orden.cantidadTotal - asignadasNoReproceso);

    const debeCerrar =
      cerrarOrden ||
      (lotesPendientes === 0 && pendientesPorAsignar === 0 && yaEntregadas + cantidad >= buenas);

    await tx.entregaCliente.create({
      data: {
        ordenId,
        empresaId: empresa.id,
        cantidad,
        fecha: fechaParsed,
        nota,
      },
    });

    if (debeCerrar) {
      await tx.ordenProduccion.update({
        where: { id: ordenId },
        data: { estado: "ENTREGADO", fechaEntregado: fechaParsed },
      });
    }

    return { cerrada: debeCerrar } as const;
  });

  if ("error" in res) return { error: res.error };

  revalidatePath(`/ordenes/${ordenId}`);
  revalidatePath(`/ordenes/${ordenId}/resumen`);
  revalidatePath("/ordenes");
  revalidatePath("/");

  return { cerrada: res.cerrada };
}

export async function cerrarOrdenEntregada(ordenId: string) {
  const { empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  const res = await prisma.$transaction(async (tx) => {
    const orden = await tx.ordenProduccion.findUnique({
      where: { id: ordenId, empresaId: empresa.id },
      include: {
        asignaciones: { select: { cantidadBuena: true } },
        entregas: { orderBy: { fecha: "desc" }, take: 1, select: { fecha: true } },
      },
    });

    if (!orden) return { error: "Orden no encontrada." };
    if (orden.estado !== "CONFECCION") {
      return { error: "Solo se pueden cerrar órdenes en etapa de Confección." };
    }

    const buenas = orden.asignaciones.reduce((sum, a) => sum + (a.cantidadBuena || 0), 0);
    if (orden.entregas.length === 0 && buenas === 0) {
      return { error: "Debes recibir prendas de talleres antes de cerrar la orden." };
    }

    await tx.ordenProduccion.update({
      where: { id: ordenId },
      data: {
        estado: "ENTREGADO",
        fechaEntregado: orden.entregas[0]?.fecha || new Date(),
      },
    });
    return null;
  });

  if (res?.error) return res;

  revalidatePath(`/ordenes/${ordenId}`);
  revalidatePath(`/ordenes/${ordenId}/resumen`);
  revalidatePath("/ordenes");
  revalidatePath("/");
}

export async function eliminarEntregaCliente(entregaId: string) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }
  if (!canDelete(user.rol)) {
    return { error: "Solo un Administrador puede eliminar entregas registradas." };
  }

  const res = await prisma.$transaction(async (tx) => {
    const entrega = await tx.entregaCliente.findUnique({
      where: { id: entregaId, empresaId: empresa.id },
      select: {
        id: true,
        ordenId: true,
        orden: { select: { estado: true } },
      },
    });

    if (!entrega) return { error: "Entrega no encontrada." } as const;
    if (entrega.orden.estado === "ENTREGADO") {
      return {
        error: "No se pueden eliminar entregas de una orden ya cerrada.",
      } as const;
    }

    await tx.entregaCliente.delete({ where: { id: entregaId } });
    return { ordenId: entrega.ordenId } as const;
  });

  if ("error" in res) return { error: res.error };

  revalidatePath(`/ordenes/${res.ordenId}`);
  revalidatePath("/ordenes");
  revalidatePath("/");
}

export async function guardarCostosMateriales(ordenId: string, costosMateriales: string) {
  try {
    const { user, empresa } = await requireAuth();
    const estadoCheck = verificarEstadoCuentaActivo(empresa);
    if (!estadoCheck.permitido) {
      return { error: estadoCheck.error };
    }
    if (!canViewCosts(user.rol)) {
      return { error: "No tienes permiso para gestionar costos." };
    }

    const parsed = parseCostosMateriales(costosMateriales);
    const precioVentaUnitario =
      parsed.precioVenta && parsed.precioVenta > 0 ? parsed.precioVenta : null;

    const existing = await prisma.ordenProduccion.findUnique({
      where: { id: ordenId, empresaId: empresa.id },
      select: { id: true },
    });
    if (!existing) {
      return { error: "Orden no encontrada." };
    }

    await prisma.ordenProduccion.update({
      where: { id: ordenId, empresaId: empresa.id },
      data: {
        costosMateriales,
        precioVentaUnitario,
      },
    });
    revalidatePath(`/ordenes/${ordenId}`);
    revalidatePath(`/ordenes/${ordenId}/resumen`);
    revalidatePath("/finanzas");
    return { success: true };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return { error: "Orden no encontrada." };
    }
    return { error: "No se pudo guardar los costos." };
  }
}
