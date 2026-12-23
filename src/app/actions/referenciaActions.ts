"use server";

import { randomUUID } from "crypto";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { canDelete } from "@/lib/permissions";
import {
  verificarEstadoCuentaActivo,
  verificarLimiteCreacion,
} from "@/lib/plan-guard";
import type { EstadoAprobacionReferencia } from "@/lib/referencias";

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXT: Record<"diseno" | "optitex", Set<string>> = {
  diseno: new Set(["jpg", "jpeg", "png", "webp", "gif", "pdf"]),
  optitex: new Set(["pds", "mrk", "dxf", "plt", "rul", "zip", "rar", "pdf", "jpg", "jpeg", "png", "webp"]),
};

/** Sube un archivo al bucket público `referencias` y devuelve su URL pública (o null si no hay archivo). */
async function subirArchivo(
  empresaId: string,
  file: File | null,
  tipo: "diseno" | "optitex"
) {
  if (!file || file.size === 0) return null;

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`El archivo (${tipo}) supera el máximo permitido de 15 MB.`);
  }

  const rawExt = file.name.split(".").pop() || "";
  const ext = rawExt.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!ext || !ALLOWED_EXT[tipo].has(ext)) {
    throw new Error(
      `Formato de archivo no permitido para ${tipo} (.${ext || "sin extensión"}).`
    );
  }

  const supabase = await createClient();
  const fileName = `${empresaId}/${Date.now()}-${randomUUID().slice(0, 8)}-${tipo}.${ext}`;

  const { error } = await supabase.storage.from("referencias").upload(fileName, file);
  if (error) throw new Error(`No se pudo subir el archivo (${tipo}): ${error.message}`);

  return supabase.storage.from("referencias").getPublicUrl(fileName).data.publicUrl;
}

async function validarClientePropuesto(empresaId: string, rawId: string | null) {
  const limpio = (rawId || "").trim();
  if (!limpio) return null;
  const cliente = await prisma.cliente.findUnique({
    where: { id: limpio, empresaId },
    select: { id: true },
  });
  return cliente ? cliente.id : null;
}

export async function createReferencia(formData: FormData) {
  const { empresa } = await requireAuth();

  const check = await verificarLimiteCreacion(empresa, "REFERENCIA");
  if (!check.permitido) {
    return { error: check.error };
  }

  const codigo = (formData.get("codigo") as string)?.trim();
  const nombrePrenda = (formData.get("nombrePrenda") as string)?.trim() || null;
  const telasDetalles = (formData.get("telasDetalles") as string)?.trim() || null;
  const insumosDetalles = (formData.get("insumosDetalles") as string)?.trim() || null;

  const estadoRaw = ((formData.get("estadoAprobacion") as string) || "POR_APROBACION")
    .trim()
    .toUpperCase();
  const estadoAprobacion: "POR_APROBACION" | "APROBADA" =
    estadoRaw === "APROBADA" ? "APROBADA" : "POR_APROBACION";

  if (!codigo) return { error: "El código es requerido." };

  let clientePropuestoId: string | null = null;
  let disenoArchivoUrl: string | null = null;
  let optitexArchivoUrl: string | null = null;
  try {
    [clientePropuestoId, disenoArchivoUrl, optitexArchivoUrl] = await Promise.all([
      validarClientePropuesto(empresa.id, formData.get("clientePropuestoId") as string | null),
      subirArchivo(empresa.id, formData.get("disenoArchivo") as File | null, "diseno"),
      subirArchivo(empresa.id, formData.get("optitexArchivo") as File | null, "optitex"),
    ]);
  } catch (e) {
    return { error: (e as Error).message };
  }

  await prisma.referencia.create({
    data: {
      codigo,
      nombrePrenda,
      telasDetalles,
      insumosDetalles,
      disenoArchivoUrl,
      optitexArchivoUrl,
      estadoAprobacion,
      clientePropuestoId,
      fechaDecision: estadoAprobacion === "APROBADA" ? new Date() : null,
      empresaId: empresa.id,
    },
  });

  revalidatePath("/referencias");
  revalidatePath("/ordenes/nuevo");

  redirect(
    estadoAprobacion === "POR_APROBACION"
      ? "/referencias?tab=por-aprobacion"
      : "/referencias"
  );
}

export async function updateReferencia(id: string, formData: FormData) {
  const { empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  const codigo = (formData.get("codigo") as string)?.trim();
  const nombrePrenda = (formData.get("nombrePrenda") as string)?.trim() || null;
  const telasDetalles = (formData.get("telasDetalles") as string)?.trim() || null;
  const insumosDetalles = (formData.get("insumosDetalles") as string)?.trim() || null;

  if (!codigo) return { error: "El código es requerido." };

  const existente = await prisma.referencia.findUnique({
    where: { id, empresaId: empresa.id },
    select: { id: true },
  });
  if (!existente) {
    return { error: "Referencia no encontrada." };
  }

  const data: {
    codigo: string;
    nombrePrenda: string | null;
    telasDetalles: string | null;
    insumosDetalles: string | null;
    clientePropuestoId?: string | null;
    disenoArchivoUrl?: string;
    optitexArchivoUrl?: string;
  } = {
    codigo,
    nombrePrenda,
    telasDetalles,
    insumosDetalles,
  };

  try {
    const [clientePropuesto, diseno, optitex] = await Promise.all([
      formData.has("clientePropuestoId")
        ? validarClientePropuesto(empresa.id, formData.get("clientePropuestoId") as string | null)
        : Promise.resolve(undefined),
      subirArchivo(empresa.id, formData.get("disenoArchivo") as File | null, "diseno"),
      subirArchivo(empresa.id, formData.get("optitexArchivo") as File | null, "optitex"),
    ]);

    if (clientePropuesto !== undefined) {
      data.clientePropuestoId = clientePropuesto;
    }
    if (diseno) data.disenoArchivoUrl = diseno;
    if (optitex) data.optitexArchivoUrl = optitex;
  } catch (e) {
    return { error: (e as Error).message };
  }

  await prisma.referencia.update({
    where: { id, empresaId: empresa.id },
    data,
  });

  revalidatePath("/referencias");
  revalidatePath(`/referencias/${id}`);
  revalidatePath("/ordenes");
  revalidatePath("/ordenes/nuevo");
  return { success: true };
}

export async function cambiarEstadoAprobacionReferencia(
  id: string,
  nuevoEstado: EstadoAprobacionReferencia,
  motivoRechazo?: string
) {
  const { empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  if (
    nuevoEstado !== "POR_APROBACION" &&
    nuevoEstado !== "APROBADA" &&
    nuevoEstado !== "NO_APROBADA"
  ) {
    return { error: "Estado de aprobación no válido." };
  }

  const res = await prisma.$transaction(async (tx) => {
    const ref = await tx.referencia.findUnique({
      where: { id, empresaId: empresa.id },
      include: { _count: { select: { ordenes: true } } },
    });

    if (!ref) {
      return { error: "Referencia no encontrada." };
    }

    if (nuevoEstado !== "APROBADA" && ref._count.ordenes > 0) {
      return {
        error:
          "No se puede pasar a Por aprobación ni a No aprobada porque esta referencia ya tiene al menos 1 orden asociada.",
      };
    }

    await tx.referencia.update({
      where: { id, empresaId: empresa.id },
      data: {
        estadoAprobacion: nuevoEstado,
        fechaDecision: nuevoEstado === "POR_APROBACION" ? null : new Date(),
        motivoRechazo:
          nuevoEstado === "NO_APROBADA" ? motivoRechazo?.trim() || null : null,
      },
    });

    return null;
  });

  if (res?.error) return res;

  revalidatePath("/referencias");
  revalidatePath(`/referencias/${id}`);
  revalidatePath("/ordenes/nuevo");
  return { success: true };
}

export async function deleteReferencia(id: string) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  if (!canDelete(user.rol)) {
    return { error: "Solo un Administrador puede eliminar referencias." };
  }

  const res = await prisma.$transaction(async (tx) => {
    const ref = await tx.referencia.findUnique({
      where: { id, empresaId: empresa.id },
      include: { _count: { select: { ordenes: true } } },
    });

    if (!ref) {
      return { error: "Referencia no encontrada." };
    }
    if (ref._count.ordenes > 0) {
      return { error: "No se puede eliminar porque tiene órdenes asociadas." };
    }

    await tx.referencia.delete({
      where: { id, empresaId: empresa.id },
    });
    return null;
  });

  if (res?.error) return res;

  revalidatePath("/referencias");
  revalidatePath("/ordenes/nuevo");
  redirect("/referencias");
}
