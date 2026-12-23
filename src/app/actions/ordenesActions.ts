"use server";

import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { verificarLimiteCreacion } from "@/lib/plan-guard";

export async function createOrden(formData: FormData) {
  const { empresa } = await requireAuth();

  const check = await verificarLimiteCreacion(empresa, "ORDEN");
  if (!check.permitido) {
    return { error: check.error };
  }

  const clienteId = formData.get("clienteId") as string;
  const referenciaId = formData.get("referenciaId") as string;
  const cantidadTotal = parseInt(formData.get("cantidadTotal") as string);
  const coloresDetalles = formData.get("coloresDetalles") as string;
  const insumosColores = (formData.get("insumosColores") as string) || null;

  if (!clienteId || !referenciaId || isNaN(cantidadTotal)) {
    return { error: "Campos obligatorios incompletos." };
  }

  const referencia = await prisma.referencia.findUnique({
    where: { id: referenciaId, empresaId: empresa.id },
    select: { id: true, codigo: true, estadoAprobacion: true },
  });
  if (!referencia) {
    return { error: "Referencia no encontrada." };
  }
  if (referencia.estadoAprobacion !== "APROBADA") {
    return {
      error: `La referencia ${referencia.codigo} no está aprobada por el cliente. Apruébala primero para poder crear una orden.`,
    };
  }

  // Consecutivo por referencia (5370-1, 5370-2...). Se usa el máximo para no repetir números si se elimina una orden.
  const { _max } = await prisma.ordenProduccion.aggregate({
    where: { referenciaId, empresaId: empresa.id },
    _max: { consecutivo: true },
  });
  const consecutivo = (_max.consecutivo ?? 0) + 1;

  const orden = await prisma.ordenProduccion.create({
    data: {
      clienteId,
      referenciaId,
      consecutivo,
      cantidadTotal,
      coloresDetalles,
      insumosColores,
      estado: "CORTE",
      empresaId: empresa.id
    }
  });

  redirect(`/ordenes/${orden.id}`);
}

export async function updateOrdenEstado(id: string, estado: string) {
  const { empresa } = await requireAuth();

  const orden = await prisma.ordenProduccion.findUnique({
    where: { id, empresaId: empresa.id },
  });

  if (!orden) return { error: "Orden no encontrada." };

  await prisma.ordenProduccion.update({
    where: { id },
    data: { estado }
  });

  revalidatePath(`/ordenes/${id}`);
  revalidatePath("/ordenes");
}

export async function marcarOrdenEntregada(id: string) {
  const { empresa } = await requireAuth();

  const orden = await prisma.ordenProduccion.findUnique({
    where: { id, empresaId: empresa.id },
    include: { asignaciones: true }
  });

  if (!orden) return { error: "Orden no encontrada." };
  if (orden.estado !== "CONFECCION") return { error: "Solo se pueden entregar órdenes en Confección." };
  if (orden.asignaciones.length === 0) return { error: "La orden no tiene lotes asignados a talleres." };

  const pendientes = orden.asignaciones.filter(a => a.estadoLote !== "ENTREGADO").length;
  if (pendientes > 0) {
    return { error: `Hay ${pendientes} lote(s) pendientes por recibir de los talleres.` };
  }

  await prisma.ordenProduccion.update({
    where: { id },
    data: { estado: "ENTREGADO", fechaEntregado: new Date() }
  });

  revalidatePath(`/ordenes/${id}`);
  revalidatePath("/ordenes");
  revalidatePath("/");
}

export async function deleteOrden(id: string) {
  const { user, empresa } = await requireAuth();
  const { canDelete } = await import("@/lib/permissions");
  if (!canDelete(user.rol)) {
    return { error: "Solo un Administrador puede eliminar órdenes." };
  }

  const orden = await prisma.ordenProduccion.findUnique({
    where: { id, empresaId: empresa.id },
    include: { _count: { select: { asignaciones: true } } }
  });

  if (!orden) return { error: "Orden no encontrada." };
  if (orden._count.asignaciones > 0) return { error: "No se puede eliminar una orden con lotes asignados." };

  await prisma.ordenProduccion.delete({ where: { id } });
  redirect("/ordenes");
}

export async function avanzarAConfeccion(formData: FormData) {
  const { empresa } = await requireAuth();

  const id = formData.get("id") as string;
  const precioCorteStr = formData.get("precioCorte") as string;
  const observacionesCorteInput = ((formData.get("observacionesCorte") as string) || "").trim();
  const coloresCortados = ((formData.get("coloresCortados") as string) || "").trim();
  const cantidadTotalCortadaStr = formData.get("cantidadTotalCortada") as string;

  const orden = await prisma.ordenProduccion.findUnique({
    where: { id, empresaId: empresa.id },
  });

  if (!orden) return { error: "Orden no encontrada." };

  const nuevaCantidadTotal = cantidadTotalCortadaStr
    ? parseInt(cantidadTotalCortadaStr)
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

  await prisma.ordenProduccion.update({
    where: { id },
    data: {
      estado: "CONFECCION",
      cantidadTotal: !isNaN(nuevaCantidadTotal) && nuevaCantidadTotal > 0 ? nuevaCantidadTotal : orden.cantidadTotal,
      coloresDetalles: nuevosColores,
      precioCorte: precioCorteStr ? parseFloat(precioCorteStr) : null,
      observacionesCorte: observacionesFinales || null,
    },
  });

  revalidatePath(`/ordenes/${id}`);
  revalidatePath("/ordenes");
}

export async function updateOrdenCorte(id: string, formData: FormData) {
  const { empresa } = await requireAuth();

  const orden = await prisma.ordenProduccion.findUnique({
    where: { id, empresaId: empresa.id },
    include: { _count: { select: { asignaciones: true } } },
  });

  if (!orden) return { error: "Orden no encontrada." };
  if (orden.estado !== "CORTE" || orden._count.asignaciones > 0) {
    return {
      error: "Solo se pueden editar órdenes en etapa de Corte sin lotes asignados.",
    };
  }

  const clienteId = ((formData.get("clienteId") as string) || "").trim();
  const cantidadTotal = parseInt(formData.get("cantidadTotal") as string);
  const coloresDetalles = ((formData.get("coloresDetalles") as string) || "").trim();
  const insumosColores = ((formData.get("insumosColores") as string) || "").trim() || null;

  if (!clienteId || isNaN(cantidadTotal) || cantidadTotal <= 0 || !coloresDetalles) {
    return { error: "Completa cliente, variantes y cantidades válidas." };
  }

  const cliente = await prisma.cliente.findUnique({
    where: { id: clienteId, empresaId: empresa.id },
    select: { id: true },
  });
  if (!cliente) return { error: "Cliente no válido." };

  await prisma.ordenProduccion.update({
    where: { id },
    data: {
      clienteId,
      cantidadTotal,
      coloresDetalles,
      insumosColores,
    },
  });

  revalidatePath(`/ordenes/${id}`);
  revalidatePath("/ordenes");
  revalidatePath("/");
}

export async function devolverOrdenACorte(ordenId: string) {
  const { empresa } = await requireAuth();

  const orden = await prisma.ordenProduccion.findUnique({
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

  await prisma.ordenProduccion.update({
    where: { id: ordenId },
    data: { estado: "CORTE" },
  });

  revalidatePath(`/ordenes/${ordenId}`);
  revalidatePath("/ordenes");
  revalidatePath("/");
  return { success: true };
}

export async function registrarEntregaCliente(ordenId: string, formData: FormData) {
  const { empresa } = await requireAuth();

  const orden = await prisma.ordenProduccion.findUnique({
    where: { id: ordenId, empresaId: empresa.id },
    include: { asignaciones: true, entregas: true },
  });

  if (!orden) return { error: "Orden no encontrada." };
  if (orden.estado !== "CONFECCION") {
    return { error: "Solo se pueden registrar entregas en órdenes en Confección." };
  }

  const cantidad = parseInt(formData.get("cantidad") as string);
  const fechaRaw = ((formData.get("fecha") as string) || "").trim();
  const nota = ((formData.get("nota") as string) || "").trim() || null;
  const cerrarOrden = formData.get("cerrarOrden") === "true";

  const buenas = orden.asignaciones.reduce((sum, a) => sum + (a.cantidadBuena || 0), 0);
  const yaEntregadas = orden.entregas.reduce((sum, e) => sum + e.cantidad, 0);
  const disponibles = Math.max(0, buenas - yaEntregadas);

  if (isNaN(cantidad) || cantidad <= 0) {
    return { error: "Ingresa una cantidad válida mayor a 0." };
  }
  if (cantidad > disponibles) {
    return {
      error: `Solo hay ${disponibles} prendas listas y pendientes por entregar al cliente.`,
    };
  }

  const fechaEntrega = fechaRaw ? new Date(`${fechaRaw}T12:00:00`) : new Date();
  if (isNaN(fechaEntrega.getTime())) {
    return { error: "Fecha de entrega inválida." };
  }

  const lotesPendientes = orden.asignaciones.filter((a) => a.estadoLote !== "ENTREGADO").length;
  const asignadasNoReproceso = orden.asignaciones
    .filter((a) => !a.esReproceso)
    .reduce((sum, a) => sum + a.cantidadAsignada, 0);
  const pendientesPorAsignar = Math.max(0, orden.cantidadTotal - asignadasNoReproceso);

  const debeCerrar =
    cerrarOrden ||
    (lotesPendientes === 0 && pendientesPorAsignar === 0 && yaEntregadas + cantidad >= buenas);

  await prisma.$transaction([
    prisma.entregaCliente.create({
      data: {
        ordenId,
        empresaId: empresa.id,
        cantidad,
        fecha: fechaEntrega,
        nota,
      },
    }),
    ...(debeCerrar
      ? [
          prisma.ordenProduccion.update({
            where: { id: ordenId },
            data: { estado: "ENTREGADO", fechaEntregado: fechaEntrega },
          }),
        ]
      : []),
  ]);

  revalidatePath(`/ordenes/${ordenId}`);
  revalidatePath(`/ordenes/${ordenId}/resumen`);
  revalidatePath("/ordenes");
  revalidatePath("/");

  return { cerrada: debeCerrar };
}

export async function cerrarOrdenEntregada(ordenId: string) {
  const { empresa } = await requireAuth();

  const orden = await prisma.ordenProduccion.findUnique({
    where: { id: ordenId, empresaId: empresa.id },
    include: {
      asignaciones: true,
      entregas: { orderBy: { fecha: "desc" } },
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

  await prisma.ordenProduccion.update({
    where: { id: ordenId },
    data: {
      estado: "ENTREGADO",
      fechaEntregado: orden.entregas[0]?.fecha || new Date(),
    },
  });

  revalidatePath(`/ordenes/${ordenId}`);
  revalidatePath(`/ordenes/${ordenId}/resumen`);
  revalidatePath("/ordenes");
  revalidatePath("/");
}

export async function eliminarEntregaCliente(entregaId: string) {
  const { user, empresa } = await requireAuth();
  const { canDelete } = await import("@/lib/permissions");
  if (!canDelete(user.rol)) {
    return { error: "Solo un Administrador puede eliminar entregas registradas." };
  }

  const entrega = await prisma.entregaCliente.findUnique({
    where: { id: entregaId, empresaId: empresa.id },
    include: { orden: true },
  });

  if (!entrega) return { error: "Entrega no encontrada." };
  if (entrega.orden.estado === "ENTREGADO") {
    return { error: "No se pueden eliminar entregas de una orden ya cerrada." };
  }

  await prisma.entregaCliente.delete({ where: { id: entregaId } });

  revalidatePath(`/ordenes/${entrega.ordenId}`);
  revalidatePath("/ordenes");
  revalidatePath("/");
}

export async function guardarCostosMateriales(ordenId: string, costosMateriales: string) {
  try {
    const { user, empresa } = await requireAuth();
    const [{ canViewCosts }, { parseCostosMateriales }] = await Promise.all([
      import("@/lib/permissions"),
      import("@/lib/ordenes"),
    ]);
    if (!canViewCosts(user.rol)) {
      return { error: "No tienes permiso para gestionar costos." };
    }
    const parsed = parseCostosMateriales(costosMateriales);
    const precioVentaUnitario =
      parsed.precioVenta && parsed.precioVenta > 0 ? parsed.precioVenta : null;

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
  } catch {
    return { error: "No se pudo guardar los costos." };
  }
}
