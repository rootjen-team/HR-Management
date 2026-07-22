import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getDefaultRoute, ROLES } from "@/lib/permissions";

export default async function Home() {
  const session = await getSession();
  if (!session) redirect("/login");

  redirect(
    getDefaultRoute(session.permissions, {
      roleName: session.role,
      tenantSlug: session.tenantSlug,
      isSuperAdmin: session.role === ROLES.SUPER_ADMIN,
    })
  );
}
