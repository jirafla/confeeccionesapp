"use server";

import { createClient } from "@/utils/supabase/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getSiteUrl } from "@/lib/site-url";
import { translateAuthError } from "@/lib/auth-errors";
import { verificarLimiteCreacion } from "@/lib/plan-guard";

export async function aceptarInvitacionAction(formData: FormData) {
  try {
    const token = (formData.get("token") as string) || "";
    const nombre = ((formData.get("nombre") as string) || "").trim();
    const password = (formData.get("password") as string) || "";
    const confirmPassword = (formData.get("confirmPassword") as string) || "";

    if (!token || !nombre || !password) {
      return { error: "Por favor completa todos los campos." };
    }

    if (password.length < 6) {
      return { error: "La contraseña debe tener al menos 6 caracteres." };
    }

    if (password !== confirmPassword) {
      return { error: "Las contraseñas no coinciden." };
    }

    const invitacion = await prisma.invitacion.findUnique({
      where: { token },
      include: { empresa: true },
    });

    if (!invitacion || invitacion.estado !== "PENDIENTE") {
      return { error: "Esta invitación ya fue utilizada o revocada." };
    }

    if (invitacion.expiresAt < new Date()) {
      return { error: "Esta invitación ha expirado. Solicita un nuevo enlace al administrador." };
    }

    const limiteCheck = await verificarLimiteCreacion(invitacion.empresa, "USUARIO");
    if (!limiteCheck.permitido) {
      return {
        error:
          "Esta empresa está actualmente en Plan Free y no admite colaboradores adicionales hasta activar Plan Premium.",
      };
    }

    const emailNormalizado = invitacion.email.trim().toLowerCase();
    const siteUrl = await getSiteUrl();
    const supabase = await createClient();

    // Cerrar sesión previa si hubiera otra cuenta abierta en el mismo navegador
    await supabase.auth.signOut();

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: emailNormalizado,
      password,
      options: {
        emailRedirectTo: `${siteUrl}/auth/callback?next=/`,
        data: {
          nombre,
          empresaId: invitacion.empresaId,
          rol: invitacion.rol,
        },
      },
    });

    if (signUpError) {
      return { error: translateAuthError(signUpError.message) };
    }

    const authUser = signUpData.user;
    if (!authUser) {
      return { error: "No se pudo crear el usuario de autenticación." };
    }

    if (authUser.identities && authUser.identities.length === 0) {
      return {
        error:
          'Este correo ya está registrado. Inicia sesión o usa "¿Olvidaste tu contraseña?" en la pantalla de acceso.',
      };
    }

    await prisma.$transaction([
      prisma.usuario.upsert({
        where: { email: emailNormalizado },
        update: {
          id: authUser.id,
          nombre,
          rol: invitacion.rol,
          empresaId: invitacion.empresaId,
        },
        create: {
          id: authUser.id,
          email: emailNormalizado,
          nombre,
          rol: invitacion.rol,
          empresaId: invitacion.empresaId,
        },
      }),
      prisma.invitacion.update({
        where: { id: invitacion.id },
        data: {
          estado: "ACEPTADA",
          nombre,
        },
      }),
    ]);

    revalidatePath("/", "layout");
    return {
      success: true,
      needsEmailConfirmation: !signUpData.session,
      email: emailNormalizado,
    };
  } catch (err: unknown) {
    console.error("Error en aceptarInvitacionAction:", err);
    const msg = err instanceof Error ? err.message : undefined;
    return { error: translateAuthError(msg) || "Error al procesar la invitación." };
  }
}
