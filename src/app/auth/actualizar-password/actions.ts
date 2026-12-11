"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { translateAuthError } from "@/lib/auth-errors";

export async function actualizarPasswordAction(formData: FormData) {
  try {
    const password = (formData.get("password") as string) || "";
    const confirmPassword = (formData.get("confirmPassword") as string) || "";

    if (!password || !confirmPassword) {
      return { error: "Por favor completa ambos campos de contraseña." };
    }

    if (password.length < 6) {
      return { error: "La contraseña debe tener al menos 6 caracteres." };
    }

    if (password !== confirmPassword) {
      return { error: "Las contraseñas no coinciden." };
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        error: "Tu enlace de recuperación ha expirado o no es válido. Solicita uno nuevo.",
      };
    }

    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      return { error: translateAuthError(error.message) };
    }

    revalidatePath("/", "layout");
    return { success: true };
  } catch (err: unknown) {
    console.error("Error en actualizarPasswordAction:", err);
    const msg = err instanceof Error ? err.message : undefined;
    return { error: translateAuthError(msg) };
  }
}
