import { redirect } from "next/navigation";

/** Tenant settings are managed from the Super Admin tenant console. */
export default async function TenantSettingsRedirect({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  redirect(`/${tenantSlug}/dashboard`);
}
