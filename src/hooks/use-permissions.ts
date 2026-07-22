"use client";

import { useCallback } from "react";
import useSWR from "swr";
import { hasPermission, ROLES } from "@/lib/permissions";
import { fetcher } from "@/lib/fetcher";
import { AUTH_ME_KEY } from "@/lib/swr-keys";

interface AuthMeResponse {
  permissions?: string[];
  role?: string;
  roleId?: number;
  tenantId?: string | null;
  tenantSlug?: string | null;
  isSuperAdmin?: boolean;
}

export function usePermissions() {
  const { data, error, isLoading, mutate } = useSWR<AuthMeResponse>(
    AUTH_ME_KEY,
    fetcher,
    { keepPreviousData: true }
  );

  const permissions = data?.permissions ?? [];
  const role = data?.role ?? null;
  const isSuperAdmin = data?.isSuperAdmin ?? role === ROLES.SUPER_ADMIN;
  const loading = isLoading && !data;

  const can = useCallback(
    (permission: string) => {
      if (!role) return false;
      return hasPermission(permission, permissions, isSuperAdmin);
    },
    [role, permissions, isSuperAdmin]
  );

  const canAny = useCallback(
    (perms: string[]) => {
      if (!role) return false;
      return perms.some((p) => hasPermission(p, permissions, isSuperAdmin));
    },
    [role, permissions, isSuperAdmin]
  );

  return {
    permissions,
    role,
    roleId: data?.roleId ?? null,
    tenantId: data?.tenantId ?? null,
    tenantSlug: data?.tenantSlug ?? null,
    isSuperAdmin,
    loading,
    error: error?.message ?? null,
    can,
    canAny,
    refresh: () => mutate(),
  };
}
