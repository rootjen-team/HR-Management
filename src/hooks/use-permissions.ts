"use client";

import { useCallback } from "react";
import useSWR from "swr";
import type { RoleName } from "@/lib/permissions";
import { hasPermission } from "@/lib/permissions";
import { fetcher } from "@/lib/fetcher";
import { AUTH_ME_KEY } from "@/lib/swr-keys";

interface AuthMeResponse {
  permissions?: string[];
  role?: RoleName;
}

export function usePermissions() {
  const { data, error, isLoading, mutate } = useSWR<AuthMeResponse>(
    AUTH_ME_KEY,
    fetcher,
    { keepPreviousData: true }
  );

  const permissions = data?.permissions ?? [];
  const role = data?.role ?? null;
  const loading = isLoading && !data;

  const can = useCallback(
    (permission: string) => {
      if (!role) return false;
      return hasPermission(role, permission, permissions);
    },
    [role, permissions]
  );

  const canAny = useCallback(
    (perms: string[]) => {
      if (!role) return false;
      return perms.some((p) => hasPermission(role, p, permissions));
    },
    [role, permissions]
  );

  return {
    permissions,
    role,
    loading,
    error: error?.message ?? null,
    can,
    canAny,
    refresh: () => mutate(),
  };
}
