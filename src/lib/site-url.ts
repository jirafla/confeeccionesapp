import { headers } from "next/headers";
import type { NextRequest } from "next/server";

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function isLocalHost(host: string): boolean {
  const lower = host.toLowerCase();
  return lower.includes("localhost") || lower.startsWith("127.0.0.1");
}

export async function getSiteUrl(): Promise<string> {
  const explicitSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicitSiteUrl) {
    return normalizeBaseUrl(explicitSiteUrl);
  }

  try {
    const headersList = await headers();
    const forwardedHost = headersList.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwardedHost || headersList.get("host")?.trim();
    const forwardedProto = headersList.get("x-forwarded-proto")?.split(",")[0]?.trim();

    if (host && (!isLocalHost(host) || !process.env.VERCEL_PROJECT_PRODUCTION_URL)) {
      const proto = forwardedProto || (isLocalHost(host) ? "http" : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // headers() no disponible fuera de una petición
  }

  const productionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (productionUrl) {
    const withProtocol = productionUrl.startsWith("http")
      ? productionUrl
      : `https://${productionUrl}`;
    return normalizeBaseUrl(withProtocol);
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    const withProtocol = vercelUrl.startsWith("http") ? vercelUrl : `https://${vercelUrl}`;
    return normalizeBaseUrl(withProtocol);
  }

  return "http://localhost:3000";
}

export function getRequestOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();

  if (forwardedHost) {
    const proto = forwardedProto || (isLocalHost(forwardedHost) ? "http" : "https");
    return `${proto}://${forwardedHost}`;
  }

  return request.nextUrl.origin;
}
