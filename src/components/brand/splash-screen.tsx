"use client";

import { useEffect } from "react";
import { APP_SPLASH_ID } from "@/components/brand/splash-screen-static";

function removeSplash() {
  document.getElementById(APP_SPLASH_ID)?.remove();
}

function isInstalledPwa() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function SplashScreen() {
  useEffect(() => {
    const splash = document.getElementById(APP_SPLASH_ID);
    if (!splash) return;

    // Installed PWA already shows Android/iOS native splash.
    // Skip our web splash so users only see one loading screen.
    if (isInstalledPwa()) {
      removeSplash();
      return;
    }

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
