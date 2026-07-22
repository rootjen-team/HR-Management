import { redirect } from "next/navigation";

export default async function ReportsIndexPage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  redirect(`/${tenantSlug}/attendance/reports/all`);
}
