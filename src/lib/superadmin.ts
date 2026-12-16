import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getSuperAdminEmails, isSuperAdminEmail } from "./superadmin-email";

export { getSuperAdminEmails, isSuperAdminEmail };

export async function requireSuperAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  if (!isSuperAdminEmail(user.email)) {
    redirect("/");
  }

  return {
    user: {
      id: user.id,
      email: (user.email || "").trim().toLowerCase(),
    },
  };
}

export async function assertSuperAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false as const,
      error: "Sesión expirada. Inicia sesión nuevamente.",
    };
  }

  if (!isSuperAdminEmail(user.email)) {
    return {
      ok: false as const,
      error: "Acceso restringido a Super Admin.",
    };
  }

  return {
    ok: true as const,
    user: {
      id: user.id,
      email: (user.email || "").trim().toLowerCase(),
    },
  };
}
