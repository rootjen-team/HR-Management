"use client";

import { useEffect } from "react";
import { useSWRConfig } from "swr";

const ACTIVITY_DEBOUNCE_MS = 800;
const MIN_REVALIDATE_GAP_MS = 3000;

/**
 * Revalidates cached API data when the user interacts (touch/click/key)
 * or returns to the tab. No interval-based polling.
 */
export function UserActivityRevalidator() {
  const { mutate } = useSWRConfig();

  useEffect(() => {
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let lastRevalidateAt = 0;

    const revalidateCached = () => {
      const now = Date.now();
      if (now - lastRevalidateAt < MIN_REVALIDATE_GAP_MS) return;
      lastRevalidateAt = now;

      mutate(
        (key) => typeof key === "string" && key.startsWith("/api/"),
        undefined,
        { revalidate: true }
      );
    };

    const scheduleRevalidate = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(revalidateCached, ACTIVITY_DEBOUNCE_MS);
    };

    const passive = { passive: true } as AddEventListenerOptions;
    window.addEventListener("touchstart", scheduleRevalidate, passive);
    window.addEventListener("click", scheduleRevalidate, passive);
    window.addEventListener("keydown", scheduleRevalidate);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        revalidateCached();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      window.removeEventListener("touchstart", scheduleRevalidate);
      window.removeEventListener("click", scheduleRevalidate);
      window.removeEventListener("keydown", scheduleRevalidate);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [mutate]);

  return null;
}
