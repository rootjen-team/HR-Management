"use client";

import { Serwist } from "@serwist/window";
import { useEffect } from "react";

export function AppSerwistProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    // Register after first paint so SW install doesn't interrupt the splash → page handoff.
    const register = () => {
      const serwist = new Serwist("/serwist/sw.js", {
        scope: "/",
        type: "classic",
      });
      void serwist.register({ immediate: false });
    };

    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
    }
  }, []);

  return children;
}
