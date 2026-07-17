"use client";

import { useEffect, useState, useCallback } from "react";
import type { RoleName } from "@/lib/permissions";
import { hasPermission } from "@/lib/permissions";

interface PermissionsState {
  permissions: string[];
  role: RoleName | null;
  loading: boolean;
}

let cachedPermissions: string[] | null = null;
let cachedRole: RoleName | null = null;

export function usePermissions() {
  const [state, setState] = useState<PermissionsState>({
    permissions: cachedPermissions ?? [],
    role: cachedRole,
    loading: !cachedPermissions,
  });

  const fetchPermissions = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (!res.ok) return;
      const data = await res.json();
      cachedPermissions = data.permissions ?? [];
      cachedRole = data.role ?? null;
      setState({
        permissions: cachedPermissions ?? [],
        role: cachedRole,
        loading: false,
      });
    } catch {
      setState((s) => ({ ...s, loading: false }));
    }
  }, []);

  useEffect(() => {
    if (!cachedPermissions) fetchPermissions();
  }, [fetchPermissions]);

  const can = useCallback(
    (permission: string) => {
      if (!state.role) return false;
      return hasPermission(state.role, permission, state.permissions);
    },
    [state.role, state.permissions]
  );

  const canAny = useCallback(
    (permissions: string[]) => {
      if (!state.role) return false;
      return permissions.some((p) => hasPermission(state.role!, p, state.permissions));
    },
    [state.role, state.permissions]
  );

  return { ...state, can, canAny, refresh: fetchPermissions };
}
