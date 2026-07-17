"use client";

import { Serwist } from "@serwist/window";
import { useEffect } from "react";

export function AppSerwistProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const serwist = new Serwist("/serwist/sw.js", {
      scope: "/",
      type: "classic",
    });

    void serwist.register({ immediate: true });
  }, []);

  return children;
}
