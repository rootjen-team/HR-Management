import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ROLES } from "@/lib/permissions";
import { SuperAdminShell } from "@/components/platform/super-admin-shell";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== ROLES.SUPER_ADMIN) {
    redirect(
      session.tenantSlug ? `/${session.tenantSlug}/dashboard` : "/login"
    );
  }

  return (
    <SuperAdminShell
      user={{
        fullName: session.fullName || session.email,
        email: session.email,
      }}
    >
      {children}
    </SuperAdminShell>
  );
}
