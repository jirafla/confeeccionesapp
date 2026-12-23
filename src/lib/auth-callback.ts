import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestOrigin } from "@/lib/site-url";
import { isSuperAdminEmail } from "@/lib/superadmin-email";
import { verificarLimiteCreacion } from "@/lib/plan-guard";

type CookieEntry = {
  name: string;
  value: string;
  options?: Parameters<NextResponse["cookies"]["set"]>[2];
};

function sanitizeNextPath(rawNext: string | null, type: EmailOtpType | null): string {
  if (rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")) {
    return rawNext;
  }
  return type === "recovery" ? "/auth/actualizar-password" : "/";
}

async function syncUsuarioEnPrisma(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}) {
  try {
    if (isSuperAdminEmail(user.email)) return;

    const existingById = await prisma.usuario.findUnique({ where: { id: user.id } });
    if (existingById) return;

    const email = user.email?.trim().toLowerCase();
    if (!email) return;

    const existingByEmail = await prisma.usuario.findUnique({ where: { email } });
    if (existingByEmail) {
      await prisma.usuario.update({
        where: { email },
        data: { id: user.id },
      });
      return;
    }

    const metadata = user.user_metadata ?? {};
    const empresaId = typeof metadata.empresaId === "string" ? metadata.empresaId.trim() : "";
    const nuevaEmpresaNombre =
      typeof metadata.nuevaEmpresaNombre === "string" ? metadata.nuevaEmpresaNombre.trim() : "";
    const nombre = typeof metadata.nombre === "string" ? metadata.nombre.trim() || null : null;
    const rolMeta = typeof metadata.rol === "string" ? metadata.rol.trim() : "";

    if (!empresaId && !nuevaEmpresaNombre) return;

    await prisma.$transaction(async (tx) => {
      let targetEmpresaId = empresaId;
      let rol = rolMeta || (empresaId ? "OPERADOR" : "ADMIN");

      if (targetEmpresaId) {
        const empresaExiste = await tx.empresa.findUnique({
          where: { id: targetEmpresaId },
          select: {
            id: true,
            plan: true,
            planCiclo: true,
            estadoCuenta: true,
            planActivadoEn: true,
            planVenceEn: true,
          },
        });
        if (!empresaExiste) return;
        const limiteCheck = await verificarLimiteCreacion(empresaExiste, "USUARIO");
        if (!limiteCheck.permitido) return;
      } else if (nuevaEmpresaNombre) {
        const nuevaEmpresa = await tx.empresa.create({
          data: { nombre: nuevaEmpresaNombre },
        });
        targetEmpresaId = nuevaEmpresa.id;
        rol = "ADMIN";
      }

      if (!targetEmpresaId) return;

      await tx.usuario.create({
        data: {
          id: user.id,
          email,
          nombre,
          empresaId: targetEmpresaId,
          rol,
        },
      });
    });
  } catch (err) {
    console.error("Error sincronizando usuario en auth callback:", err);
  }
}

export async function handleAuthCallback(request: NextRequest): Promise<NextResponse> {
  const origin = getRequestOrigin(request);
  const { searchParams } = request.nextUrl;

  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const queryError = searchParams.get("error") || searchParams.get("error_code");
  const safeNext = sanitizeNextPath(searchParams.get("next"), type);

  if (queryError) {
    return NextResponse.redirect(new URL("/login?authError=enlace_expirado", origin));
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.redirect(new URL("/login?authError=config", origin));
  }

  const cookieMap = new Map<string, CookieEntry>();

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        const merged = new Map<string, { name: string; value: string }>();
        for (const c of request.cookies.getAll()) {
          merged.set(c.name, { name: c.name, value: c.value });
        }
        for (const [name, entry] of cookieMap.entries()) {
          merged.set(name, { name, value: entry.value });
        }
        return Array.from(merged.values());
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          cookieMap.set(name, { name, value, options });
        }
      },
    },
  });

  let verifiedUser: {
    id: string;
    email?: string | null;
    user_metadata?: Record<string, unknown>;
  } | null = null;
  let authError: { message?: string } | null = null;

  if (tokenHash && type) {
    const result = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    verifiedUser = result.data.user;
    authError = result.error;
  } else if (code) {
    const result = await supabase.auth.exchangeCodeForSession(code);
    verifiedUser = result.data.user;
    authError = result.error;
  } else {
    return NextResponse.redirect(new URL("/login?authError=enlace_invalido", origin));
  }

  if (authError) {
    console.warn("Error verificando enlace de Supabase Auth:", authError.message);
    return NextResponse.redirect(new URL("/login?authError=enlace_expirado", origin));
  }

  if (verifiedUser) {
    await syncUsuarioEnPrisma(verifiedUser);
  }

  const destino =
    verifiedUser && isSuperAdminEmail(verifiedUser.email) && safeNext === "/"
      ? "/backoffice"
      : safeNext;

  const redirectUrl = new URL(destino, origin);
  if (
    destino === "/" &&
    (type === "signup" || type === "email" || Boolean(code)) &&
    !redirectUrl.searchParams.has("verified")
  ) {
    redirectUrl.searchParams.set("verified", "1");
  }

  const response = NextResponse.redirect(redirectUrl);
  for (const { name, value, options } of cookieMap.values()) {
    response.cookies.set(name, value, options);
  }

  return response;
}
