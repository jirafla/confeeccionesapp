"use server";

import { revalidatePath } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { prisma } from "@/lib/prisma";
import { assertSuperAdmin } from "@/lib/superadmin";
import { createClient } from "@/utils/supabase/server";
import { translateAuthError } from "@/lib/auth-errors";
import { EstadoCuenta, PlanCiclo, PlanTipo } from "@/lib/planes";

function createStatelessSupabase() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        flowType: "implicit",
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

function parseVencimientoYmd(raw?: string | null): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const date = trimmed.includes("T")
    ? new Date(trimmed)
    : new Date(`${trimmed}T23:59:59`);
  return isNaN(date.getTime()) ? null : date;
}

export async function actualizarPlanComercioAction(input: {
  empresaId: string;
  plan: PlanTipo;
  planCiclo: PlanCiclo | null;
  venceEnYmd: string | null;
  nota: string | null;
}) {
  const auth = await assertSuperAdmin();
  if (!auth.ok) {
    return { error: auth.error };
  }

  const empresaId = (input.empresaId || "").trim();
  if (!empresaId) {
    return { error: "Comercio inválido." };
  }

  const empresa = await prisma.empresa.findUnique({
    where: { id: empresaId },
  });

  if (!empresa) {
    return { error: "Comercio no encontrado." };
  }

  const planNuevo: PlanTipo = input.plan === "PREMIUM" ? "PREMIUM" : "FREE";
  let cicloFinal: PlanCiclo | null = null;
  let venceFinal: Date | null = null;

  if (planNuevo === "PREMIUM") {
    const ciclo = input.planCiclo;
    if (ciclo !== "MENSUAL" && ciclo !== "ANUAL" && ciclo !== "INDEFINIDO") {
      return { error: "Selecciona la modalidad del Plan Premium." };
    }
    cicloFinal = ciclo;

    if (ciclo === "MENSUAL" || ciclo === "ANUAL") {
      const parsed = parseVencimientoYmd(input.venceEnYmd);
      if (!parsed) {
        return { error: "Selecciona una fecha de vencimiento válida." };
      }
      venceFinal = parsed;
    } else {
      venceFinal = null;
    }
  }

  const notaLimpia = input.nota?.trim() || null;

  await prisma.$transaction(async (tx) => {
    await tx.empresa.update({
      where: { id: empresa.id },
      data: {
        plan: planNuevo,
        planCiclo: cicloFinal,
        estadoCuenta: "ACTIVA",
        planActivadoEn:
          planNuevo === "PREMIUM" ? new Date() : empresa.planActivadoEn,
        planVenceEn: venceFinal,
        notaBackoffice: notaLimpia,
      },
    });

    await tx.cambioPlanLog.create({
      data: {
        empresaId: empresa.id,
        planAnterior: empresa.plan,
        planNuevo,
        planCiclo: cicloFinal,
        estadoNuevo: "ACTIVA",
        venceEn: venceFinal,
        actorEmail: auth.user.email,
        nota: notaLimpia,
      },
    });
  });

  revalidatePath("/backoffice");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function cambiarEstadoCuentaComercioAction(
  empresaId: string,
  nuevoEstado: EstadoCuenta,
  nota?: string | null
) {
  const auth = await assertSuperAdmin();
  if (!auth.ok) {
    return { error: auth.error };
  }

  if (nuevoEstado !== "ACTIVA" && nuevoEstado !== "SUSPENDIDA") {
    return { error: "Estado de cuenta inválido." };
  }

  const empresa = await prisma.empresa.findUnique({
    where: { id: empresaId },
  });

  if (!empresa) {
    return { error: "Comercio no encontrado." };
  }

  const notaLimpia =
    nota?.trim() ||
    (nuevoEstado === "SUSPENDIDA"
      ? "Cuenta suspendida desde Backoffice"
      : "Cuenta reactivada desde Backoffice");

  await prisma.$transaction(async (tx) => {
    await tx.empresa.update({
      where: { id: empresa.id },
      data: {
        estadoCuenta: nuevoEstado,
        ...(nota?.trim() ? { notaBackoffice: nota.trim() } : {}),
      },
    });

    await tx.cambioPlanLog.create({
      data: {
        empresaId: empresa.id,
        planAnterior: empresa.plan,
        planNuevo: empresa.plan,
        planCiclo: empresa.planCiclo,
        estadoNuevo: nuevoEstado,
        venceEn: empresa.planVenceEn,
        actorEmail: auth.user.email,
        nota: notaLimpia,
      },
    });
  });

  revalidatePath("/backoffice");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function cambiarPasswordSuperAdminAction(formData: FormData) {
  try {
    const auth = await assertSuperAdmin();
    if (!auth.ok) {
      return { error: auth.error };
    }

    const currentPassword = (formData.get("currentPassword") as string) || "";
    const newPassword = (formData.get("newPassword") as string) || "";
    const confirmPassword = (formData.get("confirmPassword") as string) || "";

    if (!currentPassword || !newPassword || !confirmPassword) {
      return { error: "Completa todos los campos de contraseña." };
    }

    if (newPassword.length < 6) {
      return { error: "La nueva contraseña debe tener al menos 6 caracteres." };
    }

    if (newPassword !== confirmPassword) {
      return { error: "Las contraseñas nuevas no coinciden." };
    }

    const stateless = createStatelessSupabase();
    const { error: verifyError } = await stateless.auth.signInWithPassword({
      email: auth.user.email,
      password: currentPassword,
    });

    if (verifyError) {
      return { error: "La contraseña actual es incorrecta." };
    }

    const supabase = await createClient();
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      return { error: translateAuthError(updateError.message) };
    }

    return { success: true };
  } catch (err: unknown) {
    console.error("Error en cambiarPasswordSuperAdminAction:", err);
    const msg = err instanceof Error ? err.message : undefined;
    return { error: translateAuthError(msg) };
  }
}
