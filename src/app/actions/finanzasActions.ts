"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth";
import { canDelete, canViewCosts } from "@/lib/permissions";
import { verificarAccesoFinanzas } from "@/lib/plan-guard";
import { prisma } from "@/lib/prisma";
import { parseCostosMateriales } from "@/lib/ordenes";
import { parseFechaInputColombia } from "@/lib/dates";
import {
  calcularCobroOrden,
  CATEGORIAS_GASTO,
  METODOS_PAGO,
} from "@/lib/finanzas";

export async function actualizarPrecioVentaOrden(
  ordenId: string,
  precioVentaUnitario: number | null
) {
  const { user, empresa } = await requireAuth();
  if (!canViewCosts(user.rol)) {
    return { error: "No tienes permiso para gestionar precios de venta." };
  }
  const accesoPlan = verificarAccesoFinanzas(empresa);
  if (!accesoPlan.permitido) {
    return { error: accesoPlan.error };
  }

  if (
    precioVentaUnitario !== null &&
    (!Number.isFinite(precioVentaUnitario) || precioVentaUnitario < 0)
  ) {
    return { error: "Ingresa un precio de venta válido." };
  }

  const precioLimpio =
    precioVentaUnitario && precioVentaUnitario > 0 ? precioVentaUnitario : null;

  const res = await prisma.$transaction(async (tx) => {
    const orden = await tx.ordenProduccion.findUnique({
      where: { id: ordenId, empresaId: empresa.id },
      select: { id: true, costosMateriales: true },
    });

    if (!orden) return { error: "Orden no encontrada." };

    const currentCostos = parseCostosMateriales(orden.costosMateriales);
    const nuevoCostos = {
      telas: currentCostos.telas,
      insumos: currentCostos.insumos,
      ...(precioLimpio ? { precioVenta: precioLimpio } : {}),
    };

    await tx.ordenProduccion.update({
      where: { id: ordenId },
      data: {
        precioVentaUnitario: precioLimpio,
        costosMateriales: JSON.stringify(nuevoCostos),
      },
    });
    return null;
  });

  if (res?.error) return res;

  revalidatePath("/finanzas");
  revalidatePath(`/ordenes/${ordenId}`);
  revalidatePath(`/ordenes/${ordenId}/resumen`);
  return { success: true };
}

export async function registrarCobroCliente(ordenId: string, formData: FormData) {
  const { user, empresa } = await requireAuth();
  if (!canViewCosts(user.rol)) {
    return { error: "No tienes permiso para registrar cobros a clientes." };
  }
  const accesoPlan = verificarAccesoFinanzas(empresa);
  if (!accesoPlan.permitido) {
    return { error: accesoPlan.error };
  }

  const monto = parseFloat(formData.get("monto") as string);
  const fecha = parseFechaInputColombia(formData.get("fecha")) || new Date();
  const metodoRaw = ((formData.get("metodo") as string) || "").trim();
  const metodo = METODOS_PAGO.some((m) => m.id === metodoRaw) ? metodoRaw : null;
  const nota = ((formData.get("nota") as string) || "").trim() || null;

  if (!Number.isFinite(monto) || monto <= 0) {
    return { error: "Ingresa un monto válido mayor a 0." };
  }

  const res = await prisma.$transaction(async (tx) => {
    const orden = await tx.ordenProduccion.findUnique({
      where: { id: ordenId, empresaId: empresa.id },
      select: {
        estado: true,
        cantidadTotal: true,
        precioVentaUnitario: true,
        costosMateriales: true,
        cobros: { select: { monto: true } },
        asignaciones: { select: { cantidadBuena: true } },
      },
    });

    if (!orden) return { error: "Orden no encontrada." };

    const cantidadBuenas = orden.asignaciones.reduce(
      (sum, a) => sum + (a.cantidadBuena || 0),
      0
    );

    const calc = calcularCobroOrden({
      estado: orden.estado,
      cantidadTotal: orden.cantidadTotal,
      cantidadBuenas,
      precioVentaUnitario: orden.precioVentaUnitario,
      costosMateriales: orden.costosMateriales,
      cobros: orden.cobros,
    });

    if (calc.valorVentaTotal > 0 && monto > calc.saldoPorCobrar + 0.01) {
      return {
        error: `El cobro ($${Math.round(monto).toLocaleString("es-CO")}) supera el saldo pendiente ($${Math.round(calc.saldoPorCobrar).toLocaleString("es-CO")}).`,
      };
    }

    await tx.cobroCliente.create({
      data: {
        ordenId,
        empresaId: empresa.id,
        monto,
        fecha,
        metodo,
        nota,
      },
    });
    return null;
  });

  if (res?.error) return res;

  revalidatePath("/finanzas");
  revalidatePath(`/ordenes/${ordenId}`);
  revalidatePath(`/ordenes/${ordenId}/resumen`);
  return { success: true };
}

export async function eliminarCobroCliente(cobroId: string) {
  const { user, empresa } = await requireAuth();
  if (!canDelete(user.rol)) {
    return { error: "Solo un Administrador puede eliminar cobros registrados." };
  }
  const accesoPlan = verificarAccesoFinanzas(empresa);
  if (!accesoPlan.permitido) {
    return { error: accesoPlan.error };
  }

  const cobro = await prisma.cobroCliente.findUnique({
    where: { id: cobroId, empresaId: empresa.id },
    select: { id: true, ordenId: true },
  });

  if (!cobro) return { error: "Cobro no encontrado." };

  await prisma.cobroCliente.delete({ where: { id: cobroId } });

  revalidatePath("/finanzas");
  revalidatePath(`/ordenes/${cobro.ordenId}`);
  revalidatePath(`/ordenes/${cobro.ordenId}/resumen`);
  return { success: true };
}

export async function crearGastoOperativo(formData: FormData) {
  const { user, empresa } = await requireAuth();
  if (!canViewCosts(user.rol)) {
    return { error: "No tienes permiso para registrar gastos operativos." };
  }
  const accesoPlan = verificarAccesoFinanzas(empresa);
  if (!accesoPlan.permitido) {
    return { error: accesoPlan.error };
  }

  const concepto = ((formData.get("concepto") as string) || "").trim();
  const categoriaRaw = ((formData.get("categoria") as string) || "").trim();
  const categoria = CATEGORIAS_GASTO.some((c) => c.id === categoriaRaw)
    ? categoriaRaw
    : "OTROS";
  const monto = parseFloat(formData.get("monto") as string);
  const fecha = parseFechaInputColombia(formData.get("fecha")) || new Date();
  const nota = ((formData.get("nota") as string) || "").trim() || null;

  if (!concepto) {
    return { error: "Ingresa un concepto para el gasto." };
  }
  if (!Number.isFinite(monto) || monto <= 0) {
    return { error: "Ingresa un monto válido mayor a 0." };
  }

  await prisma.gastoOperativo.create({
    data: {
      concepto,
      categoria,
      monto,
      fecha,
      nota,
      empresaId: empresa.id,
    },
  });

  revalidatePath("/finanzas");
  return { success: true };
}

export async function eliminarGastoOperativo(gastoId: string) {
  const { user, empresa } = await requireAuth();
  if (!canDelete(user.rol)) {
    return { error: "Solo un Administrador puede eliminar gastos operativos." };
  }
  const accesoPlan = verificarAccesoFinanzas(empresa);
  if (!accesoPlan.permitido) {
    return { error: accesoPlan.error };
  }

  const gasto = await prisma.gastoOperativo.findUnique({
    where: { id: gastoId, empresaId: empresa.id },
    select: { id: true },
  });

  if (!gasto) return { error: "Gasto no encontrado." };

  await prisma.gastoOperativo.delete({ where: { id: gastoId } });

  revalidatePath("/finanzas");
  return { success: true };
}
