'use server'

import { requireAuth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { canManageUsers, getRoleInfo } from "@/lib/permissions"
import { getSiteUrl } from "@/lib/site-url"
import { translateAuthError } from "@/lib/auth-errors"
import { createClient } from "@/utils/supabase/server"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { verificarEstadoCuentaActivo, verificarLimiteCreacion } from "@/lib/plan-guard"

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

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
  )
}

export async function updateEmpresaAction(formData: FormData) {
  const { user, empresa } = await requireAuth();

  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }

  if (!canManageUsers(user.rol)) {
    return { error: "No tienes permiso para editar la empresa." }
  }

  const nombre = ((formData.get("nombre") as string) || "").trim();
  const nit = ((formData.get("nit") as string) || "").trim() || null;

  if (!nombre) return { error: "El nombre es requerido." }

  try {
    await prisma.empresa.update({
      where: { id: empresa.id },
      data: { nombre, nit }
    });
    
    revalidatePath("/configuracion");
    return { success: true };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : "Error al actualizar empresa." }
  }
}

export async function crearInvitacionAction(formData: FormData) {
  const { user, empresa } = await requireAuth();

  if (!canManageUsers(user.rol)) {
    return { error: "Solo un Administrador puede invitar colaboradores." };
  }

  const limiteCheck = await verificarLimiteCreacion(empresa, "USUARIO");
  if (!limiteCheck.permitido) {
    return { error: limiteCheck.error };
  }

  const email = ((formData.get("email") as string) || "").trim().toLowerCase();
  const nombre = ((formData.get("nombre") as string) || "").trim();
  const rol = ((formData.get("rol") as string) || "OPERADOR").trim().toUpperCase();

  if (!email || !email.includes("@")) {
    return { error: "Ingresa un correo electrónico válido." };
  }

  if (!["ADMIN", "SUPERVISOR", "OPERADOR"].includes(rol)) {
    return { error: "Rol no válido." };
  }

  const existente = await prisma.usuario.findUnique({ where: { email } });
  if (existente) {
    if (existente.empresaId === empresa.id) {
      return { error: "Este correo ya pertenece a un miembro activo de tu empresa." };
    }
    return { error: "Este correo ya está registrado en otra cuenta." };
  }

  // Revocar invitaciones pendientes previas al mismo correo en esta empresa
  await prisma.invitacion.updateMany({
    where: {
      empresaId: empresa.id,
      email,
      estado: "PENDIENTE",
    },
    data: { estado: "REVOCADA" },
  });

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  const invitacion = await prisma.invitacion.create({
    data: {
      email,
      nombre: nombre || null,
      rol,
      empresaId: empresa.id,
      expiresAt,
    },
  });

  // Construir URL absoluta usando resolución dinámica de producción/host
  const siteUrl = await getSiteUrl();
  const inviteUrl = `${siteUrl}/invitacion/${invitacion.token}`;

  let emailSent = false;
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    try {
      const roleInfo = getRoleInfo(rol);
      const safeNombre = escapeHtml(nombre);
      const safeEmpresaNombre = escapeHtml(empresa.nombre);
      const safeRoleLabel = escapeHtml(roleInfo.label);
      const fromEmail = process.env.RESEND_FROM_EMAIL || "Confección <onboarding@resend.dev>";
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [email],
          subject: `Invitación a unirte a ${empresa.nombre} en Confección`,
          html: `
            <!DOCTYPE html>
            <html lang="es">
              <body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:32px 16px;">
                  <tr>
                    <td align="center">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
                        <tr>
                          <td style="padding:24px 28px 18px;border-bottom:1px solid #f1f5f9;">
                            <table role="presentation" cellspacing="0" cellpadding="0">
                              <tr>
                                <td style="width:36px;height:36px;background-color:#2563eb;border-radius:10px;text-align:center;vertical-align:middle;color:#ffffff;font-weight:800;font-size:18px;">C</td>
                                <td style="padding-left:10px;font-size:18px;font-weight:800;color:#0f172a;">Confección</td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:28px;">
                            <h2 style="color:#0f172a;margin:0 0 12px;font-size:20px;">Hola${safeNombre ? ` ${safeNombre}` : ""},</h2>
                            <p style="color:#475569;line-height:1.6;margin:0 0 24px;font-size:15px;">
                              Has sido invitado(a) a colaborar en <strong>${safeEmpresaNombre}</strong> con el rol de <strong>${safeRoleLabel}</strong>.
                            </p>
                            <div style="margin:0 0 24px;">
                              <a href="${inviteUrl}" style="background-color:#2563eb;color:#ffffff;padding:13px 24px;border-radius:12px;text-decoration:none;font-weight:700;font-size:14px;display:inline-block;">
                                Aceptar invitación y crear contraseña
                              </a>
                            </div>
                            <p style="color:#64748b;font-size:12px;line-height:1.5;margin:0;word-break:break-all;">
                              Si el botón no funciona, copia y pega este enlace en tu navegador:<br/>
                              <a href="${inviteUrl}" style="color:#2563eb;">${inviteUrl}</a>
                            </p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </body>
            </html>
          `,
        }),
      });
      emailSent = res.ok;
    } catch {
      emailSent = false;
    }
  }

  revalidatePath("/configuracion");
  return {
    success: true,
    inviteUrl,
    emailSent,
  };
}

export async function revocarInvitacionAction(invitacionId: string) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }
  if (!canManageUsers(user.rol)) {
    return { error: "No autorizado." };
  }

  await prisma.invitacion.updateMany({
    where: { id: invitacionId, empresaId: empresa.id },
    data: { estado: "REVOCADA" },
  });

  revalidatePath("/configuracion");
  return { success: true };
}

export async function cambiarRolUsuarioAction(usuarioId: string, nuevoRol: string) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }
  if (!canManageUsers(user.rol)) {
    return { error: "Solo un Administrador puede cambiar roles." };
  }

  if (!["ADMIN", "SUPERVISOR", "OPERADOR"].includes(nuevoRol)) {
    return { error: "Rol inválido." };
  }

  if (usuarioId === user.id && nuevoRol !== "ADMIN") {
    return { error: "No puedes quitarte el rol de Administrador a ti mismo." };
  }

  await prisma.usuario.updateMany({
    where: { id: usuarioId, empresaId: empresa.id },
    data: { rol: nuevoRol },
  });

  revalidatePath("/configuracion");
  return { success: true };
}

export async function eliminarUsuarioEquipoAction(usuarioId: string) {
  const { user, empresa } = await requireAuth();
  const estadoCheck = verificarEstadoCuentaActivo(empresa);
  if (!estadoCheck.permitido) {
    return { error: estadoCheck.error };
  }
  if (!canManageUsers(user.rol)) {
    return { error: "Solo un Administrador puede eliminar usuarios." };
  }

  if (usuarioId === user.id) {
    return { error: "No puedes eliminar tu propio usuario." };
  }

  await prisma.usuario.deleteMany({
    where: { id: usuarioId, empresaId: empresa.id },
  });

  revalidatePath("/configuracion");
  return { success: true };
}

export async function enviarResetPasswordUsuarioAction(usuarioId: string) {
  try {
    const { user, empresa } = await requireAuth();
    const estadoCheck = verificarEstadoCuentaActivo(empresa);
    if (!estadoCheck.permitido) {
      return { error: estadoCheck.error };
    }
    if (!canManageUsers(user.rol)) {
      return { error: "Solo un Administrador puede restablecer contraseñas de usuarios." };
    }

    const target = await prisma.usuario.findFirst({
      where: { id: usuarioId, empresaId: empresa.id },
    });

    if (!target) {
      return { error: "Usuario no encontrado." };
    }

    const siteUrl = await getSiteUrl();
    const supabase = createStatelessSupabase();

    const { error } = await supabase.auth.resetPasswordForEmail(target.email, {
      redirectTo: `${siteUrl}/auth/actualizar-password`,
    });

    if (error) {
      return { error: translateAuthError(error.message) };
    }

    return { success: true, email: target.email };
  } catch (err: unknown) {
    console.error("Error en enviarResetPasswordUsuarioAction:", err);
    const msg = err instanceof Error ? err.message : undefined;
    return { error: translateAuthError(msg) };
  }
}

export async function cambiarMiPasswordAction(formData: FormData) {
  try {
    const { user, empresa } = await requireAuth();
    const estadoCheck = verificarEstadoCuentaActivo(empresa);
    if (!estadoCheck.permitido) {
      return { error: estadoCheck.error };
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
      email: user.email,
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
    console.error("Error en cambiarMiPasswordAction:", err);
    const msg = err instanceof Error ? err.message : undefined;
    return { error: translateAuthError(msg) };
  }
}
