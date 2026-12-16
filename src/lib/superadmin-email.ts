export function getSuperAdminEmails(): string[] {
  const raw = process.env.SUPERADMIN_EMAILS || "";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const allowlist = getSuperAdminEmails();
  return allowlist.includes(normalized);
}
