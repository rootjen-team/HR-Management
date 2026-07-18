"use client";

import { Serwist } from "@serwist/window";
import { useEffect } from "react";

const CACHE_BUST_KEY = "dine-n-me-sw-cache-bust-v4";

async function clearLegacyCaches() {
  if (!("caches" in window)) return;
  const keys = await caches.keys();
  await Promise.all(keys.map((key) => caches.delete(key)));
}

export function AppSerwistProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const register = async () => {
      // One-time purge so old precached /login + RSC/chunk caches cannot break menus.
      if (localStorage.getItem(CACHE_BUST_KEY) !== "1") {
        try {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((reg) => reg.unregister()));
          await clearLegacyCaches();
          localStorage.setItem(CACHE_BUST_KEY, "1");
        } catch {
          // Continue to register even if cleanup fails.
        }
      }

      const serwist = new Serwist("/serwist/sw.js", {
        scope: "/",
        type: "classic",
      });

      void serwist.register({ immediate: true });
    };

    if (document.readyState === "complete") {
      void register();
    } else {
      window.addEventListener("load", () => void register(), { once: true });
    }
  }, []);

  return children;
}
