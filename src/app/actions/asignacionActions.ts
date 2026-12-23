"use server";

import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { canDelete, canViewCosts } from "@/lib/permissions";
import { verificarEstadoCuentaActivo } from "@/lib/plan-guard";
import { calcularPagoLote } from "@/lib/talleres";
import { parseVariantes } from "@/lib/ordenes";
import { parseFechaInputColombia } from "@/lib/dates";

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
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }
  const puedeVerCostos = canViewCosts(user.rol);

  const tallerId = ((formData.get("tallerId") as string) || "").trim();
  const cantidadAsignada = parseInt(formData.get("cantidadAsignada") as string, 10);
  const coloresAsignados = ((formData.get("coloresAsignados") as string) || "").trim() || null;
  const precioRaw = formData.get("precioUnitario") as string;
  const precioUnitario = puedeVerCostos && precioRaw ? parseFloat(precioRaw) : 0;
  const fechaEnvio = parseFechaInputColombia(formData.get("fechaEnvio"));
  const fechaEntregaRaw = formData.get("fechaEntregaEsperada");
  const fechaEntregaStr = typeof fechaEntregaRaw === "string" ? fechaEntregaRaw.trim() : "";
  const fechaEntregaEsperada = fechaEntregaStr
    ? parseFechaInputColombia(fechaEntregaStr)
    : null;
  const insumosEntregados = ((formData.get("insumosEntregados") as string) || "").trim() || null;

  if (fechaEntregaStr && !fechaEntregaEsperada) {
    return { error: "La fecha de entrega pactada no es válida." };
  }

  if (
    !tallerId ||
    isNaN(cantidadAsignada) ||
    cantidadAsignada <= 0 ||
    !Number.isFinite(precioUnitario) ||
    precioUnitario < 0 ||
    !fechaEnvio
  ) {
    return { error: "Campos obligatorios incompletos o inválidos." };
  }

  const errorColores = validarColoresAsignados(coloresAsignados, cantidadAsignada);
  if (errorColores) return { error: errorColores };

  const res = await prisma.$transaction(async (tx) => {
    const [orden, taller] = await Promise.all([
      tx.ordenProduccion.findUnique({
        where: { id: ordenId, empresaId: empresa.id },
        include: {
          asignaciones: {
            select: { esReproceso: true, cantidadAsignada: true },
          },
        },
      }),
      tx.taller.findUnique({
        where: { id: tallerId, empresaId: empresa.id },
        select: { id: true },
      }),
    ]);

    if (!orden) return { error: "Orden no encontrada." };
    if (orden.estado === "ENTREGADO") {
      return { error: "No se pueden asignar lotes a una orden ya entregada." };
    }
    if (!taller) return { error: "Taller no encontrado." };

    const asignadoActual = orden.asignaciones
      .filter((a) => !a.esReproceso)
      .reduce((sum, a) => sum + a.cantidadAsignada, 0);

    if (asignadoActual + cantidadAsignada > orden.cantidadTotal) {
      return {
        error: `La cantidad supera la orden original. Faltan por asignar solo ${orden.cantidadTotal - asignadoActual} prendas.`,
      };
    }

    await tx.asignacion.create({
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

    if (orden.estado !== "CONFECCION") {
      await tx.ordenProduccion.update({
        where: { id: ordenId },
        data: { estado: "CONFECCION" },
      });
    }

    return null;
  });

  if (res?.error) return res;

  revalidatePath(`/ordenes/${ordenId}`);
  revalidatePath("/ordenes");
  revalidatePath(`/talleres/${tallerId}`);
  revalidatePath("/talleres");
  revalidatePath("/");
}

export async function updateAsignacion(asignacionId: string, formData: FormData) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }
  const puedeVerCostos = canViewCosts(user.rol);

  const tallerId = ((formData.get("tallerId") as string) || "").trim();
  const cantidadAsignada = parseInt(formData.get("cantidadAsignada") as string, 10);
  const coloresAsignados = ((formData.get("coloresAsignados") as string) || "").trim() || null;
  const precioRaw = formData.get("precioUnitario") as string;
  const fechaEnvio = parseFechaInputColombia(formData.get("fechaEnvio"));
  const fechaEntregaRaw = formData.get("fechaEntregaEsperada");
  const fechaEntregaStr = typeof fechaEntregaRaw === "string" ? fechaEntregaRaw.trim() : "";
  const fechaEntregaEsperada = fechaEntregaStr
    ? parseFechaInputColombia(fechaEntregaStr)
    : null;
  const insumosEntregados = ((formData.get("insumosEntregados") as string) || "").trim() || null;

  if (fechaEntregaStr && !fechaEntregaEsperada) {
    return { error: "La fecha de entrega pactada no es válida." };
  }

  if (!tallerId || isNaN(cantidadAsignada) || cantidadAsignada <= 0 || !fechaEnvio) {
    return { error: "Campos obligatorios incompletos o inválidos." };
  }

  const errorColores = validarColoresAsignados(coloresAsignados, cantidadAsignada);
  if (errorColores) return { error: errorColores };

  const res = await prisma.$transaction(async (tx) => {
    const [asignacion, taller] = await Promise.all([
      tx.asignacion.findUnique({
        where: { id: asignacionId, empresaId: empresa.id },
        include: {
          abonos: { select: { monto: true } },
          orden: {
            select: {
              cantidadTotal: true,
              asignaciones: {
                select: { id: true, esReproceso: true, cantidadAsignada: true },
              },
            },
          },
        },
      }),
      tx.taller.findUnique({
        where: { id: tallerId, empresaId: empresa.id },
        select: { id: true },
      }),
    ]);

    if (!asignacion) return { error: "Lote no encontrado." } as const;
    if (asignacion.estadoLote !== "ASIGNADO") {
      return { error: "Solo se pueden editar lotes que aún están en taller." } as const;
    }
    if (!taller) return { error: "Taller no encontrado." } as const;

    const precioUnitario = puedeVerCostos
      ? precioRaw !== null && precioRaw !== ""
        ? parseFloat(precioRaw)
        : 0
      : asignacion.precioUnitario;

    if (!Number.isFinite(precioUnitario) || precioUnitario < 0) {
      return { error: "El precio unitario no es válido." } as const;
    }

    if (!asignacion.esReproceso) {
      const otrosAsignados = asignacion.orden.asignaciones
        .filter((a) => !a.esReproceso && a.id !== asignacion.id)
        .reduce((sum, a) => sum + a.cantidadAsignada, 0);

      if (otrosAsignados + cantidadAsignada > asignacion.orden.cantidadTotal) {
        return {
          error: `La cantidad supera la orden original. Máximo permitido para este lote: ${asignacion.orden.cantidadTotal - otrosAsignados} prendas.`,
        } as const;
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
      } as const;
    }

    const nuevoEstadoPago =
      nuevoPago.totalNeto > 0 && nuevoPago.saldoPendiente <= 0.01 ? "PAGADO" : "PENDIENTE";

    await tx.asignacion.update({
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

    return { ordenId: asignacion.ordenId, tallerAnteriorId: asignacion.tallerId } as const;
  });

  if ("error" in res) return { error: res.error };

  revalidatePath(`/ordenes/${res.ordenId}`);
  revalidatePath("/ordenes");
  revalidatePath(`/talleres/${res.tallerAnteriorId}`);
  if (tallerId !== res.tallerAnteriorId) {
    revalidatePath(`/talleres/${tallerId}`);
  }
  revalidatePath("/talleres");
  revalidatePath("/finanzas");
  revalidatePath("/");
}

export async function deleteAsignacion(asignacionId: string) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }
  if (!canDelete(user.rol)) {
    return { error: "Solo un Administrador puede anular o eliminar lotes." };
  }

  const res = await prisma.$transaction(async (tx) => {
    const asignacion = await tx.asignacion.findUnique({
      where: { id: asignacionId, empresaId: empresa.id },
      include: { _count: { select: { abonos: true } } },
    });

    if (!asignacion) return { error: "Lote no encontrado." } as const;
    if (asignacion.estadoLote !== "ASIGNADO") {
      return {
        error: "No se puede eliminar un lote que ya fue recibido y conciliado.",
      } as const;
    }
    if (asignacion._count.abonos > 0) {
      return {
        error: "No se puede eliminar un lote que ya tiene abonos registrados.",
      } as const;
    }

    await tx.asignacion.delete({ where: { id: asignacionId } });
    return { ordenId: asignacion.ordenId, tallerId: asignacion.tallerId } as const;
  });

  if ("error" in res) return { error: res.error };

  revalidatePath(`/ordenes/${res.ordenId}`);
  revalidatePath("/ordenes");
  revalidatePath(`/talleres/${res.tallerId}`);
  revalidatePath("/talleres");
  revalidatePath("/finanzas");
  revalidatePath("/");
}

export async function conciliarAsignacion(asignacionId: string, formData: FormData) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }
  const puedeVerCostos = canViewCosts(user.rol);

  const cantidadBuenaInput = parseInt(formData.get("cantidadBuena") as string, 10);
  const reprocesosInput = parseInt(formData.get("reprocesos") as string, 10);
  const mermasRaw = formData.get("mermas") as string;
  const mermas = mermasRaw ? parseInt(mermasRaw, 10) : 0;
  const motivoMerma = ((formData.get("motivoMerma") as string) || "").trim() || null;

  const accionReproceso = formData.get("accionReproceso") as string;
  const descuentoReproceso = puedeVerCostos
    ? Math.max(0, parseFloat(formData.get("descuentoReproceso") as string) || 0)
    : 0;

  const nuevoTallerId = ((formData.get("nuevoTallerId") as string) || "").trim();
  const nuevoPrecioUnitario = puedeVerCostos
    ? Math.max(0, parseFloat(formData.get("nuevoPrecioUnitario") as string) || 0)
    : 0;

  if (
    isNaN(cantidadBuenaInput) ||
    isNaN(reprocesosInput) ||
    isNaN(mermas) ||
    cantidadBuenaInput < 0 ||
    reprocesosInput < 0 ||
    mermas < 0
  ) {
    return { error: "Debe ingresar números válidos no negativos." };
  }

  const res = await prisma.$transaction(async (tx) => {
    const asignacion = await tx.asignacion.findUnique({
      where: { id: asignacionId, empresaId: empresa.id },
      include: { abonos: { select: { monto: true } } },
    });

    if (!asignacion) return { error: "Asignación no encontrada." } as const;
    if (asignacion.estadoLote !== "ASIGNADO") {
      return { error: "Este lote ya fue recibido y conciliado." } as const;
    }

    let cantidadBuena = cantidadBuenaInput;
    let reprocesos = reprocesosInput;

    if (cantidadBuena + reprocesos + mermas !== asignacion.cantidadAsignada) {
      return {
        error: `Descuadre: La suma de buenas (${cantidadBuena}), reprocesos (${reprocesos}) y mermas (${mermas}) debe ser igual a ${asignacion.cantidadAsignada}.`,
      } as const;
    }

    let notasReproceso: string | null = null;
    let tallerReprocesoId: string | null = null;

    if (reprocesos > 0) {
      if (accionReproceso === "INTERNO") {
        cantidadBuena += reprocesos;
        notasReproceso = `Ajuste Interno a ${reprocesos} prendas defectuosas.`;
        reprocesos = 0;
      } else if (accionReproceso === "MISMO_TALLER" || accionReproceso === "OTRO_TALLER") {
        const destinoId =
          accionReproceso === "MISMO_TALLER" ? asignacion.tallerId : nuevoTallerId;
        if (!destinoId) {
          return { error: "Debe seleccionar un taller para el reproceso." } as const;
        }

        if (accionReproceso === "OTRO_TALLER") {
          const tallerDestino = await tx.taller.findUnique({
            where: { id: destinoId, empresaId: empresa.id },
            select: { id: true },
          });
          if (!tallerDestino) {
            return { error: "Taller de destino no encontrado." } as const;
          }
        }

        const ahora = new Date();
        const entregaEstimada = new Date(ahora);
        entregaEstimada.setDate(entregaEstimada.getDate() + 3);

        await tx.asignacion.create({
          data: {
            ordenId: asignacion.ordenId,
            tallerId: destinoId,
            cantidadAsignada: reprocesos,
            precioUnitario: nuevoPrecioUnitario,
            fechaEnvio: ahora,
            fechaEntregaEsperada: entregaEstimada,
            esReproceso: true,
            empresaId: empresa.id,
          },
        });
        tallerReprocesoId = destinoId;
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

    await tx.asignacion.update({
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

    return {
      ordenId: asignacion.ordenId,
      tallerId: asignacion.tallerId,
      tallerReprocesoId,
    } as const;
  });

  if ("error" in res) return { error: res.error };

  revalidatePath(`/ordenes/${res.ordenId}`);
  revalidatePath(`/talleres/${res.tallerId}`);
  if (res.tallerReprocesoId && res.tallerReprocesoId !== res.tallerId) {
    revalidatePath(`/talleres/${res.tallerReprocesoId}`);
  }
  revalidatePath("/ordenes");
  revalidatePath("/talleres");
  revalidatePath("/finanzas");
  revalidatePath("/");
}

export async function registrarAbono(asignacionId: string, formData: FormData) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }
  if (!canViewCosts(user.rol)) {
    return { error: "No tienes permiso para registrar pagos o abonos." };
  }

  const monto = parseFloat(formData.get("monto") as string);
  const fecha = parseFechaInputColombia(formData.get("fecha")) || new Date();
  const nota = ((formData.get("nota") as string) || "").trim() || null;

  if (!Number.isFinite(monto) || monto <= 0) {
    return { error: "Ingresa un monto válido mayor a 0." };
  }

  const res = await prisma.$transaction(async (tx) => {
    const asignacion = await tx.asignacion.findUnique({
      where: { id: asignacionId, empresaId: empresa.id },
      include: { abonos: { select: { monto: true } } },
    });

    if (!asignacion) return { error: "Lote no encontrado." } as const;

    const pago = calcularPagoLote(asignacion);
    if (monto > pago.saldoPendiente + 0.01) {
      return {
        error: `El abono ($${monto.toLocaleString("es-CO")}) supera el saldo pendiente ($${pago.saldoPendiente.toLocaleString("es-CO")}).`,
      } as const;
    }

    const saldoRestante = Math.max(0, pago.saldoPendiente - monto);
    const nuevoEstadoPago =
      pago.totalNeto > 0 && saldoRestante <= 0.01 ? "PAGADO" : "PENDIENTE";

    await tx.abono.create({
      data: {
        asignacionId,
        monto,
        fecha,
        nota,
      },
    });
    await tx.asignacion.update({
      where: { id: asignacionId },
      data: { estadoPago: nuevoEstadoPago },
    });

    return { ordenId: asignacion.ordenId, tallerId: asignacion.tallerId } as const;
  });

  if ("error" in res) return { error: res.error };

  revalidatePath(`/ordenes/${res.ordenId}`);
  revalidatePath(`/talleres/${res.tallerId}`);
  revalidatePath("/talleres");
  revalidatePath("/ordenes");
  revalidatePath("/finanzas");
}

export async function eliminarAbono(abonoId: string) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }
  if (!canDelete(user.rol)) {
    return { error: "Solo un Administrador puede eliminar abonos." };
  }

  const res = await prisma.$transaction(async (tx) => {
    const abono = await tx.abono.findFirst({
      where: {
        id: abonoId,
        asignacion: { empresaId: empresa.id },
      },
      include: {
        asignacion: {
          include: { abonos: { select: { id: true, monto: true } } },
        },
      },
    });

    if (!abono) return { error: "Abono no encontrado." } as const;

    const abonosRestantes = abono.asignacion.abonos.filter((a) => a.id !== abonoId);
    const pago = calcularPagoLote({
      ...abono.asignacion,
      abonos: abonosRestantes,
    });
    const nuevoEstadoPago =
      pago.totalNeto > 0 && pago.saldoPendiente <= 0.01 ? "PAGADO" : "PENDIENTE";

    await tx.abono.delete({ where: { id: abonoId } });
    await tx.asignacion.update({
      where: { id: abono.asignacionId },
      data: { estadoPago: nuevoEstadoPago },
    });

    return {
      ordenId: abono.asignacion.ordenId,
      tallerId: abono.asignacion.tallerId,
    } as const;
  });

  if ("error" in res) return { error: res.error };

  revalidatePath(`/ordenes/${res.ordenId}`);
  revalidatePath(`/talleres/${res.tallerId}`);
  revalidatePath("/talleres");
  revalidatePath("/ordenes");
  revalidatePath("/finanzas");
}
