"use client";

import { useCallback } from "react";
import { useSWRConfig } from "swr";

type KeyMatcher = (key: string) => boolean;

/**
 * Revalidates only Super Admin resources related to a completed mutation.
 * SWR only fetches matching keys that are already mounted or cached.
 */
export function usePlatformCache() {
  const { mutate } = useSWRConfig();

  const revalidate = useCallback(
    (matches: KeyMatcher) =>
      mutate(
        (key) => typeof key === "string" && matches(key),
        undefined,
        { revalidate: true }
      ),
    [mutate]
  );

  const refreshTenants = useCallback(
    () => revalidate((key) => key === "/api/tenants" || key.startsWith("/api/tenants/")),
    [revalidate]
  );
  const refreshRoles = useCallback(
    () => revalidate((key) => key === "/api/roles" || key.startsWith("/api/roles?")),
    [revalidate]
  );
  const refreshUsers = useCallback(
    () => revalidate((key) => key === "/api/users" || key.startsWith("/api/users?")),
    [revalidate]
  );
  const refreshAudit = useCallback(
    () => revalidate((key) => key === "/api/audit" || key.startsWith("/api/audit?")),
    [revalidate]
  );

  return { refreshTenants, refreshRoles, refreshUsers, refreshAudit };
}
