import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/utils/supabase/server";
import { isSuperAdminEmail } from "@/lib/superadmin-email";

export const dynamic = "force-dynamic";

// Diagnóstico de producción restringido a Super Admin.
export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user || !isSuperAdminEmail(data.user.email)) {
    return NextResponse.json({ error: "Acceso restringido" }, { status: 403 });
  }

  const result: Record<string, unknown> = {
    env: {
      DATABASE_URL: !!process.env.DATABASE_URL,
      DATABASE_URL_pgbouncer: process.env.DATABASE_URL?.includes("pgbouncer=true") ?? false,
      DATABASE_URL_port: process.env.DATABASE_URL?.match(/:(\d+)\//)?.[1] ?? null,
      DIRECT_URL: !!process.env.DIRECT_URL,
      NEXT_PUBLIC_SUPABASE_URL: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    },
    auth: { ok: true, userId: data.user.id },
  };

  try {
    const [empresas, talleres, ordenes, invitaciones] = await Promise.all([
      prisma.empresa.count(),
      prisma.taller.count(),
      prisma.ordenProduccion.count(),
      prisma.invitacion.count(),
    ]);
    result.db = { ok: true, empresas, talleres, ordenes, invitaciones };
  } catch (e: unknown) {
    result.db = {
      ok: false,
      error: e instanceof Error ? e.message : "Error de conexión a la base de datos",
    };
  }

  return NextResponse.json(result);
}
