import AppShell from "@/components/AppShell";
import { requireAuth } from "@/lib/auth";
import { getRoleInfo } from "@/lib/permissions";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, empresa } = await requireAuth();
  const roleInfo = getRoleInfo(user.rol);

  return (
    <AppShell empresaNombre={empresa.nombre} userRolLabel={roleInfo.label}>
      {children}
    </AppShell>
  );
}
