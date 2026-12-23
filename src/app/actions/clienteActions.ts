"use server";

import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { canDelete } from "@/lib/permissions";
import {
  verificarEstadoCuentaActivo,
  verificarLimiteCreacion,
} from "@/lib/plan-guard";

export async function createCliente(formData: FormData) {
  const { empresa } = await requireAuth();

  const check = await verificarLimiteCreacion(empresa, "CLIENTE");
  if (!check.permitido) {
    return { error: check.error };
  }

  const nombre = ((formData.get("nombre") as string) || "").trim();
  const telefono = ((formData.get("telefono") as string) || "").trim() || null;

  if (!nombre) return { error: "El nombre es requerido." };

  await prisma.cliente.create({
    data: { nombre, telefono, empresaId: empresa.id },
  });

  revalidatePath("/clientes");
  redirect("/clientes");
}

export async function updateCliente(id: string, formData: FormData) {
  const { empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  const nombre = ((formData.get("nombre") as string) || "").trim();
  const telefono = ((formData.get("telefono") as string) || "").trim() || null;

  if (!nombre) return { error: "El nombre es requerido." };

  const result = await prisma.cliente.updateMany({
    where: { id, empresaId: empresa.id },
    data: { nombre, telefono },
  });

  if (result.count === 0) {
    return { error: "Cliente no encontrado." };
  }

  revalidatePath("/clientes");
  revalidatePath("/ordenes");
  redirect("/clientes");
}

export async function deleteCliente(id: string) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  if (!canDelete(user.rol)) {
    return { error: "Solo un Administrador puede eliminar clientes." };
  }

  const res = await prisma.$transaction(async (tx) => {
    const c = await tx.cliente.findUnique({
      where: { id, empresaId: empresa.id },
      include: { _count: { select: { ordenes: true } } },
    });

    if (!c) return { error: "Cliente no encontrado." };
    if (c._count.ordenes > 0) {
      return { error: "No se puede eliminar un cliente con órdenes asociadas." };
    }

    await tx.cliente.delete({
      where: { id, empresaId: empresa.id },
    });
    return null;
  });

  if (res?.error) return res;

  revalidatePath("/clientes");
  redirect("/clientes");
}
