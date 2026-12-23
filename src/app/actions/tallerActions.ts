"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import {
  verificarEstadoCuentaActivo,
  verificarLimiteCreacion,
} from "@/lib/plan-guard";

export async function createTallerAction(formData: FormData) {
  const { empresa } = await requireAuth();

  const check = await verificarLimiteCreacion(empresa, "TALLER");
  if (!check.permitido) {
    return { error: check.error };
  }

  const nombre = ((formData.get("nombre") as string) || "").trim();
  const telefono = ((formData.get("telefono") as string) || "").trim() || null;
  const direccion = ((formData.get("direccion") as string) || "").trim() || null;
  const destacado = formData.get("destacado") === "true";
  const capacidadRaw = (formData.get("capacidad") as string) || "";
  const capacidad = ["BAJA", "MEDIA", "ALTA"].includes(capacidadRaw) ? capacidadRaw : null;

  if (!nombre) {
    return { error: "El nombre del taller es requerido." };
  }

  await prisma.taller.create({
    data: {
      nombre,
      telefono,
      direccion,
      destacado,
      capacidad,
      empresaId: empresa.id,
    },
  });

  revalidatePath("/talleres");
  redirect("/talleres");
}

export async function updateTallerAction(id: string, formData: FormData) {
  const { empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  const nombre = ((formData.get("nombre") as string) || "").trim();
  const telefono = ((formData.get("telefono") as string) || "").trim() || null;
  const direccion = ((formData.get("direccion") as string) || "").trim() || null;
  const destacado = formData.get("destacado") === "true";
  const capacidadRaw = (formData.get("capacidad") as string) || "";
  const capacidad = ["BAJA", "MEDIA", "ALTA"].includes(capacidadRaw) ? capacidadRaw : null;

  if (!nombre) {
    return { error: "El nombre del taller es requerido." };
  }

  const result = await prisma.taller.updateMany({
    where: { id, empresaId: empresa.id },
    data: { nombre, telefono, direccion, destacado, capacidad },
  });

  if (result.count === 0) {
    return { error: "Taller no encontrado." };
  }

  revalidatePath("/talleres");
  revalidatePath(`/talleres/${id}`);
  revalidatePath("/ordenes");
  revalidatePath("/");
  return { success: true };
}
