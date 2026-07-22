import { AppLayout } from "@/components/layout/app-layout";
import { getSession } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { getTenantBySlug } from "@/lib/tenant";
import { ROLES } from "@/lib/permissions";

export default async function TenantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  const tenant = await getTenantBySlug(tenantSlug);
  if (!tenant || tenant.status === "suspended") {
    notFound();
  }

  const session = await getSession();
  if (!session) redirect("/login");

  if (session.role !== ROLES.SUPER_ADMIN) {
    if (session.tenantSlug !== tenantSlug) {
      redirect(`/${session.tenantSlug}/dashboard`);
    }
  }

  return <AppLayout tenantSlug={tenantSlug}>{children}</AppLayout>;
}
