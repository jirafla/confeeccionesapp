"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { verificarLimiteCreacion } from "@/lib/plan-guard";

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
  const nombre = ((formData.get("nombre") as string) || "").trim();
  const telefono = formData.get("telefono") as string;
  const direccion = formData.get("direccion") as string;
  const destacado = formData.get("destacado") === "true";
  const capacidadRaw = (formData.get("capacidad") as string) || "";
  const capacidad = ["BAJA", "MEDIA", "ALTA"].includes(capacidadRaw) ? capacidadRaw : null;

  if (!nombre) return;

  await prisma.taller.update({
    where: { id, empresaId: empresa.id },
    data: { nombre, telefono, direccion, destacado, capacidad }
  });

  revalidatePath(`/talleres`);
  revalidatePath(`/talleres/${id}`);
}
