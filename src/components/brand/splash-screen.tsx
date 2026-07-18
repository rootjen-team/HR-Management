"use client";

import { useEffect } from "react";
import { APP_SPLASH_ID } from "@/components/brand/splash-screen-static";

const SPLASH_SESSION_KEY = "dine-n-me-splash-shown";

function removeSplash() {
  document.getElementById(APP_SPLASH_ID)?.remove();
}

export function SplashScreen() {
  useEffect(() => {
    const splash = document.getElementById(APP_SPLASH_ID);
    if (!splash) return;

    // Service worker activation can reload the page once on first PWA open.
    // Skip the second splash so users only see one loading screen.
    if (sessionStorage.getItem(SPLASH_SESSION_KEY) === "1") {
      removeSplash();
      return;
    }

    sessionStorage.setItem(SPLASH_SESSION_KEY, "1");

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
