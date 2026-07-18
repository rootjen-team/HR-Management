"use client";

import { useEffect } from "react";
import { APP_SPLASH_ID } from "@/components/brand/splash-screen-static";

export function SplashScreen() {
  useEffect(() => {
    const splash = document.getElementById(APP_SPLASH_ID);
    if (!splash) return;

    const fadeTimer = window.setTimeout(() => {
      splash.classList.add("opacity-0", "pointer-events-none");
    }, 1700);

    const hideTimer = window.setTimeout(() => {
      splash.remove();
    }, 2200);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  return null;
}
