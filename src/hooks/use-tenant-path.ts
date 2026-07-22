"use client";

import { useParams } from "next/navigation";
import { usePermissions } from "@/hooks/use-permissions";

/** Build a tenant-scoped path: tenantPath("/staff") → "/dine/staff" */
export function useTenantPath() {
  const params = useParams();
  const { tenantSlug: sessionSlug } = usePermissions();
  const slug = (params?.tenantSlug as string) || sessionSlug || "";

  function tenantPath(path: string) {
    const clean = path.startsWith("/") ? path : `/${path}`;
    if (!slug) return clean;
    return `/${slug}${clean}`;
  }

  return { slug, tenantPath };
}
