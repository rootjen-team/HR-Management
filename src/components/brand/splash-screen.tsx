"use client";

import { useEffect } from "react";
import { APP_SPLASH_ID } from "@/components/brand/splash-screen-static";

function removeSplash() {
  document.getElementById(APP_SPLASH_ID)?.remove();
}

export function SplashScreen() {
  useEffect(() => {
    const splash = document.getElementById(APP_SPLASH_ID);
    if (!splash) return;

    // Same timing for browser and installed app — exact same web loading UI.
    const fadeTimer = window.setTimeout(() => {
      splash.classList.add("opacity-0", "pointer-events-none");
    }, 1700);

    const hideTimer = window.setTimeout(() => {
      removeSplash();
    }, 2200);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  return null;
}
