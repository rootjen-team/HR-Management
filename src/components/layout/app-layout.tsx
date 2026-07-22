import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AppShell } from "./app-shell";
import { ROLES } from "@/lib/permissions";
import { getTenantBranding } from "@/lib/tenant-assets";
import { buildTenantThemeStyle } from "@/lib/theme";

export async function AppLayout({
  children,
  tenantSlug,
}: {
  children: React.ReactNode;
  tenantSlug?: string;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  if (session.role === ROLES.SUPER_ADMIN && !tenantSlug) {
    redirect("/super-admin/dashboard");
  }

  let branding: Awaited<ReturnType<typeof getTenantBranding>> = null;
  let themeStyle: Record<string, string> | undefined;

  const tenantId = session.tenantId;
  if (tenantId) {
    branding = await getTenantBranding(tenantId);
    if (branding) {
      themeStyle = buildTenantThemeStyle(branding.themePrimary, branding.themeSecondary);
    }
  } else if (tenantSlug) {
    const { getTenantBySlug } = await import("@/lib/tenant");
    const tenant = await getTenantBySlug(tenantSlug);
    if (tenant) {
      branding = await getTenantBranding(tenant.id);
      if (branding) {
        themeStyle = buildTenantThemeStyle(branding.themePrimary, branding.themeSecondary);
      }
    }
  }

  const user = {
    fullName: session.fullName || session.email,
    email: session.email,
    role: session.role,
    roleId: session.roleId,
    tenantId: session.tenantId,
    tenantSlug: session.tenantSlug ?? tenantSlug ?? null,
    permissions: session.permissions?.length ? session.permissions : undefined,
    isSuperAdmin: session.role === ROLES.SUPER_ADMIN,
  };

  return (
    <div style={themeStyle as React.CSSProperties | undefined}>
      <AppShell user={user} branding={branding}>
        {children}
      </AppShell>
    </div>
  );
}
