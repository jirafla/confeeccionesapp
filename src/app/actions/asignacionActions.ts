"use server";

import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { canDelete, canViewCosts } from "@/lib/permissions";
import { calcularPagoLote } from "@/lib/talleres";
import { parseVariantes } from "@/lib/ordenes";

function parseFechaInput(raw: FormDataEntryValue | null): Date | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const date = trimmed.includes("T") ? new Date(trimmed) : new Date(`${trimmed}T12:00:00`);
  return isNaN(date.getTime()) ? null : date;
}

function validarColoresAsignados(
  coloresRaw: string | null,
  cantidadAsignada: number
): string | null {
  if (!coloresRaw) return null;
  const parsed = parseVariantes(coloresRaw);
  if (parsed.length === 0) return null;
  const todasNumericas = parsed.every((p) => p.cantidad !== null && p.cantidad > 0);
  if (todasNumericas) {
    const suma = parsed.reduce((acc, p) => acc + (p.cantidad || 0), 0);
    if (suma !== cantidadAsignada) {
      return `La suma por colores (${suma} uds) debe coincidir con la cantidad asignada (${cantidadAsignada} uds).`;
    }
  }
  return null;
}

export async function createAsignacion(ordenId: string, formData: FormData) {
  const { user, empresa } = await requireAuth();
  const puedeVerCostos = canViewCosts(user.rol);

  const tallerId = (formData.get("tallerId") as string) || "";
  const cantidadAsignada = parseInt(formData.get("cantidadAsignada") as string);
  const coloresAsignados = ((formData.get("coloresAsignados") as string) || "").trim() || null;
  const precioRaw = formData.get("precioUnitario") as string;
  const precioUnitario = puedeVerCostos && precioRaw ? parseFloat(precioRaw) : 0;
  const fechaEnvio = parseFechaInput(formData.get("fechaEnvio"));
  const fechaEntregaRaw = formData.get("fechaEntregaEsperada");
  const fechaEntregaStr = typeof fechaEntregaRaw === "string" ? fechaEntregaRaw.trim() : "";
  const fechaEntregaEsperada = fechaEntregaStr ? parseFechaInput(fechaEntregaStr) : null;
  const insumosEntregados = ((formData.get("insumosEntregados") as string) || "").trim() || null;

  if (fechaEntregaStr && !fechaEntregaEsperada) {
    return { error: "La fecha de entrega pactada no es válida." };
  }

  if (
    !tallerId ||
    isNaN(cantidadAsignada) ||
    cantidadAsignada <= 0 ||
    isNaN(precioUnitario) ||
    precioUnitario < 0 ||
    !fechaEnvio
  ) {
    return { error: "Campos obligatorios incompletos o inválidos." };
  }

  const errorColores = validarColoresAsignados(coloresAsignados, cantidadAsignada);
  if (errorColores) return { error: errorColores };

  const [orden, taller] = await Promise.all([
    prisma.ordenProduccion.findUnique({
      where: { id: ordenId, empresaId: empresa.id },
      include: { asignaciones: true },
    }),
    prisma.taller.findUnique({
      where: { id: tallerId, empresaId: empresa.id },
      select: { id: true },
    }),
  ]);

  if (!orden) return { error: "Orden no encontrada." };
  if (!taller) return { error: "Taller no encontrado." };

  const asignadoActual = orden.asignaciones
    .filter((a) => !a.esReproceso)
    .reduce((sum, a) => sum + a.cantidadAsignada, 0);

  if (asignadoActual + cantidadAsignada > orden.cantidadTotal) {
    return {
      error: `La cantidad supera la orden original. Faltan por asignar solo ${orden.cantidadTotal - asignadoActual} prendas.`,
    };
  }

  await prisma.asignacion.create({
    data: {
      ordenId,
      tallerId,
      cantidadAsignada,
      coloresAsignados,
      precioUnitario,
      fechaEnvio,
      fechaEntregaEsperada,
      insumosEntregados,
      empresaId: empresa.id,
    },
  });

  if (orden.estado !== "CONFECCION" && orden.estado !== "ENTREGADO") {
    await prisma.ordenProduccion.update({
      where: { id: ordenId },
      data: { estado: "CONFECCION" },
    });
  }

  revalidatePath(`/ordenes/${ordenId}`);
  revalidatePath("/ordenes");
  revalidatePath(`/talleres/${tallerId}`);
  revalidatePath("/talleres");
  revalidatePath("/");
}

export async function updateAsignacion(asignacionId: string, formData: FormData) {
  const { user, empresa } = await requireAuth();
  const puedeVerCostos = canViewCosts(user.rol);

  const asignacion = await prisma.asignacion.findUnique({
    where: { id: asignacionId, empresaId: empresa.id },
    include: {
      abonos: true,
      orden: { include: { asignaciones: true } },
    },
  });

  if (!asignacion) return { error: "Lote no encontrado." };
  if (asignacion.estadoLote !== "ASIGNADO") {
    return { error: "Solo se pueden editar lotes que aún están en taller." };
  }

  const tallerId = (formData.get("tallerId") as string) || "";
  const cantidadAsignada = parseInt(formData.get("cantidadAsignada") as string);
  const coloresAsignados = ((formData.get("coloresAsignados") as string) || "").trim() || null;
  const precioRaw = formData.get("precioUnitario") as string;
  const precioUnitario = puedeVerCostos
    ? precioRaw !== null && precioRaw !== ""
      ? parseFloat(precioRaw)
      : 0
    : asignacion.precioUnitario;
  const fechaEnvio = parseFechaInput(formData.get("fechaEnvio"));
  const fechaEntregaRaw = formData.get("fechaEntregaEsperada");
  const fechaEntregaStr = typeof fechaEntregaRaw === "string" ? fechaEntregaRaw.trim() : "";
  const fechaEntregaEsperada = fechaEntregaStr ? parseFechaInput(fechaEntregaStr) : null;
  const insumosEntregados = ((formData.get("insumosEntregados") as string) || "").trim() || null;

  if (fechaEntregaStr && !fechaEntregaEsperada) {
    return { error: "La fecha de entrega pactada no es válida." };
  }

  if (
    !tallerId ||
    isNaN(cantidadAsignada) ||
    cantidadAsignada <= 0 ||
    isNaN(precioUnitario) ||
    precioUnitario < 0 ||
    !fechaEnvio
  ) {
    return { error: "Campos obligatorios incompletos o inválidos." };
  }

  const errorColores = validarColoresAsignados(coloresAsignados, cantidadAsignada);
  if (errorColores) return { error: errorColores };

  const taller = await prisma.taller.findUnique({
    where: { id: tallerId, empresaId: empresa.id },
    select: { id: true },
  });
  if (!taller) return { error: "Taller no encontrado." };

  if (!asignacion.esReproceso) {
    const otrosAsignados = asignacion.orden.asignaciones
      .filter((a) => !a.esReproceso && a.id !== asignacion.id)
      .reduce((sum, a) => sum + a.cantidadAsignada, 0);

    if (otrosAsignados + cantidadAsignada > asignacion.orden.cantidadTotal) {
      return {
        error: `La cantidad supera la orden original. Máximo permitido para este lote: ${asignacion.orden.cantidadTotal - otrosAsignados} prendas.`,
      };
    }
  }

  const nuevoPago = calcularPagoLote({
    cantidadAsignada,
    precioUnitario,
    mermas: asignacion.mermas,
    descuentoReproceso: asignacion.descuentoReproceso,
    abonos: asignacion.abonos,
  });

  if (nuevoPago.totalNeto + 0.01 < nuevoPago.totalAbonado) {
    return {
      error: `El nuevo total ($${nuevoPago.totalNeto.toLocaleString("es-CO")}) no puede ser menor a lo ya abonado ($${nuevoPago.totalAbonado.toLocaleString("es-CO")}).`,
    };
  }

  const nuevoEstadoPago =
    nuevoPago.totalNeto > 0 && nuevoPago.saldoPendiente <= 0.01 ? "PAGADO" : "PENDIENTE";

  await prisma.asignacion.update({
    where: { id: asignacionId },
    data: {
      tallerId,
      cantidadAsignada,
      coloresAsignados,
      precioUnitario,
      fechaEnvio,
      fechaEntregaEsperada,
      insumosEntregados,
      estadoPago: nuevoEstadoPago,
    },
  });

  revalidatePath(`/ordenes/${asignacion.ordenId}`);
  revalidatePath("/ordenes");
  revalidatePath(`/talleres/${asignacion.tallerId}`);
  if (tallerId !== asignacion.tallerId) {
    revalidatePath(`/talleres/${tallerId}`);
  }
  revalidatePath("/talleres");
  revalidatePath("/");
}

export async function deleteAsignacion(asignacionId: string) {
  const { user, empresa } = await requireAuth();
  if (!canDelete(user.rol)) {
    return { error: "Solo un Administrador puede anular o eliminar lotes." };
  }

  const asignacion = await prisma.asignacion.findUnique({
    where: { id: asignacionId, empresaId: empresa.id },
    include: { abonos: true },
  });

  if (!asignacion) return { error: "Lote no encontrado." };
  if (asignacion.estadoLote !== "ASIGNADO") {
    return { error: "No se puede eliminar un lote que ya fue recibido y conciliado." };
  }
  if (asignacion.abonos.length > 0) {
    return { error: "No se puede eliminar un lote que ya tiene abonos registrados." };
  }

  await prisma.asignacion.delete({ where: { id: asignacionId } });

  revalidatePath(`/ordenes/${asignacion.ordenId}`);
  revalidatePath("/ordenes");
  revalidatePath(`/talleres/${asignacion.tallerId}`);
  revalidatePath("/talleres");
  revalidatePath("/");
}

export async function conciliarAsignacion(asignacionId: string, formData: FormData) {
  const { user, empresa } = await requireAuth();
  const puedeVerCostos = canViewCosts(user.rol);

  let cantidadBuena = parseInt(formData.get("cantidadBuena") as string);
  let reprocesos = parseInt(formData.get("reprocesos") as string);
  const mermasRaw = formData.get("mermas") as string;
  const mermas = mermasRaw ? parseInt(mermasRaw) : 0;
  const motivoMerma = ((formData.get("motivoMerma") as string) || "").trim() || null;

  const accionReproceso = formData.get("accionReproceso") as string;
  const descuentoReproceso = puedeVerCostos
    ? Math.max(0, parseFloat(formData.get("descuentoReproceso") as string) || 0)
    : 0;

  const nuevoTallerId = formData.get("nuevoTallerId") as string;
  const nuevoPrecioUnitario = puedeVerCostos
    ? Math.max(0, parseFloat(formData.get("nuevoPrecioUnitario") as string) || 0)
    : 0;

  if (
    isNaN(cantidadBuena) ||
    isNaN(reprocesos) ||
    isNaN(mermas) ||
    cantidadBuena < 0 ||
    reprocesos < 0 ||
    mermas < 0
  ) {
    return { error: "Debe ingresar números válidos no negativos." };
  }

  const asignacion = await prisma.asignacion.findUnique({
    where: { id: asignacionId, empresaId: empresa.id },
    include: { abonos: true },
  });

  if (!asignacion) return { error: "Asignación no encontrada." };

  if (cantidadBuena + reprocesos + mermas !== asignacion.cantidadAsignada) {
    return {
      error: `Descuadre: La suma de buenas (${cantidadBuena}), reprocesos (${reprocesos}) y mermas (${mermas}) debe ser igual a ${asignacion.cantidadAsignada}.`,
    };
  }

  let notasReproceso: string | null = null;

  if (reprocesos > 0) {
    if (accionReproceso === "INTERNO") {
      cantidadBuena += reprocesos;
      notasReproceso = `Ajuste Interno a ${reprocesos} prendas defectuosas.`;
      reprocesos = 0;
    } else if (accionReproceso === "MISMO_TALLER" || accionReproceso === "OTRO_TALLER") {
      const destinoId = accionReproceso === "MISMO_TALLER" ? asignacion.tallerId : nuevoTallerId;
      if (!destinoId) return { error: "Debe seleccionar un taller para el reproceso." };

      if (accionReproceso === "OTRO_TALLER") {
        const tallerDestino = await prisma.taller.findUnique({
          where: { id: destinoId, empresaId: empresa.id },
          select: { id: true },
        });
        if (!tallerDestino) return { error: "Taller de destino no encontrado." };
      }

      await prisma.asignacion.create({
        data: {
          ordenId: asignacion.ordenId,
          tallerId: destinoId,
          cantidadAsignada: reprocesos,
          precioUnitario: nuevoPrecioUnitario,
          fechaEnvio: new Date(),
          fechaEntregaEsperada: new Date(new Date().setDate(new Date().getDate() + 3)),
          esReproceso: true,
          empresaId: empresa.id,
        },
      });
      notasReproceso = `Se enviaron ${reprocesos} prendas a reproceso.`;
    }
  }

  const pago = calcularPagoLote({
    cantidadAsignada: asignacion.cantidadAsignada,
    precioUnitario: asignacion.precioUnitario,
    mermas,
    descuentoReproceso,
    abonos: asignacion.abonos,
  });

  const estadoPagoActualizado =
    pago.totalNeto > 0 && pago.saldoPendiente <= 0.01 ? "PAGADO" : asignacion.estadoPago;

  await prisma.asignacion.update({
    where: { id: asignacionId },
    data: {
      cantidadBuena,
      reprocesos,
      mermas,
      motivoMerma: mermas > 0 ? motivoMerma : null,
      fechaConciliacion: new Date(),
      estadoLote: "ENTREGADO",
      descuentoReproceso,
      notasReproceso,
      estadoPago: estadoPagoActualizado,
    },
  });

  revalidatePath(`/ordenes/${asignacion.ordenId}`);
  revalidatePath(`/talleres/${asignacion.tallerId}`);
  revalidatePath("/ordenes");
  revalidatePath("/talleres");
  revalidatePath("/");
}

export async function registrarAbono(asignacionId: string, formData: FormData) {
  const { user, empresa } = await requireAuth();
  if (!canViewCosts(user.rol)) {
    return { error: "No tienes permiso para registrar pagos o abonos." };
  }

  const monto = parseFloat(formData.get("monto") as string);
  const fecha = parseFechaInput(formData.get("fecha")) || new Date();
  const nota = ((formData.get("nota") as string) || "").trim() || null;

  if (isNaN(monto) || monto <= 0) {
    return { error: "Ingresa un monto válido mayor a 0." };
  }

  const asignacion = await prisma.asignacion.findUnique({
    where: { id: asignacionId, empresaId: empresa.id },
    include: { abonos: true },
  });

  if (!asignacion) return { error: "Lote no encontrado." };

  const pago = calcularPagoLote(asignacion);
  if (monto > pago.saldoPendiente + 0.01) {
    return {
      error: `El abono ($${monto.toLocaleString("es-CO")}) supera el saldo pendiente ($${pago.saldoPendiente.toLocaleString("es-CO")}).`,
    };
  }

  const saldoRestante = Math.max(0, pago.saldoPendiente - monto);
  const nuevoEstadoPago = pago.totalNeto > 0 && saldoRestante <= 0.01 ? "PAGADO" : "PENDIENTE";

  await prisma.$transaction([
    prisma.abono.create({
      data: {
        asignacionId,
        monto,
        fecha,
        nota,
      },
    }),
    prisma.asignacion.update({
      where: { id: asignacionId },
      data: { estadoPago: nuevoEstadoPago },
    }),
  ]);

  revalidatePath(`/ordenes/${asignacion.ordenId}`);
  revalidatePath(`/talleres/${asignacion.tallerId}`);
  revalidatePath("/talleres");
  revalidatePath("/ordenes");
  revalidatePath("/finanzas");
}

export async function eliminarAbono(abonoId: string) {
  const { user, empresa } = await requireAuth();
  if (!canDelete(user.rol)) {
    return { error: "Solo un Administrador puede eliminar abonos." };
  }

  const abono = await prisma.abono.findFirst({
    where: {
      id: abonoId,
      asignacion: { empresaId: empresa.id },
    },
    include: {
      asignacion: {
        include: { abonos: true },
      },
    },
  });

  if (!abono) return { error: "Abono no encontrado." };

  const abonosRestantes = abono.asignacion.abonos.filter((a) => a.id !== abonoId);
  const pago = calcularPagoLote({
    ...abono.asignacion,
    abonos: abonosRestantes,
  });
  const nuevoEstadoPago =
    pago.totalNeto > 0 && pago.saldoPendiente <= 0.01 ? "PAGADO" : "PENDIENTE";

  await prisma.$transaction([
    prisma.abono.delete({ where: { id: abonoId } }),
    prisma.asignacion.update({
      where: { id: abono.asignacionId },
      data: { estadoPago: nuevoEstadoPago },
    }),
  ]);

  revalidatePath(`/ordenes/${abono.asignacion.ordenId}`);
  revalidatePath(`/talleres/${abono.asignacion.tallerId}`);
  revalidatePath("/talleres");
  revalidatePath("/ordenes");
  revalidatePath("/finanzas");
}
