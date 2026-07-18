"use client";

import { Serwist } from "@serwist/window";
import { useEffect } from "react";

const SW_RELOAD_KEY = "dine-n-me-sw-reload";

export function AppSerwistProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const register = () => {
      const serwist = new Serwist("/serwist/sw.js", {
        scope: "/",
        type: "classic",
      });

      // When a new SW takes control after deploy, hard-reload once so the
      // client picks up matching HTML + chunk hashes (avoids ChunkLoadError).
      serwist.addEventListener("controlling", () => {
        if (sessionStorage.getItem(SW_RELOAD_KEY) === "1") return;
        sessionStorage.setItem(SW_RELOAD_KEY, "1");
        window.location.reload();
      });

      void serwist.register({ immediate: true }).then(() => {
        sessionStorage.removeItem(SW_RELOAD_KEY);
      });
    };

    // Register after first paint so install work doesn't fight the splash.
    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
    }
  }, []);

  return children;
}
