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

    // SW activation may reload once on update — skip the second splash.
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
