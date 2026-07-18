"use client";

import { useEffect, useState } from "react";

export const APP_SPLASH_ID = "app-splash";

const SPLASH_SESSION_KEY = "dine-n-me-splash-shown";

function isInstalledPwa() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Web-only animated splash.
 * Installed PWA already has the OS splash — showing this again causes double loading.
 */
export function AppSplash() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return true;
    if (isInstalledPwa()) return false;
    if (sessionStorage.getItem(SPLASH_SESSION_KEY) === "1") return false;
    return true;
  });
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible) return;

    if (isInstalledPwa()) {
      setVisible(false);
      return;
    }

    if (sessionStorage.getItem(SPLASH_SESSION_KEY) === "1") {
      setVisible(false);
      return;
    }

    sessionStorage.setItem(SPLASH_SESSION_KEY, "1");

    const fadeTimer = window.setTimeout(() => setFading(true), 1700);
    const hideTimer = window.setTimeout(() => setVisible(false), 2200);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      id={APP_SPLASH_ID}
      aria-hidden={fading ? true : undefined}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 200,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(to bottom right, #f0fdf4, #ecfdf5, #dcfce7)",
        transition: "opacity 500ms ease-out",
        opacity: fading ? 0 : 1,
        pointerEvents: fading ? "none" : "auto",
      }}
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: 112, height: 112 }}
      >
        <div
          className="absolute inset-0 rounded-full logo-loader-glow"
          style={{ backgroundColor: "rgba(22, 163, 74, 0.1)" }}
          aria-hidden
        />
        <div className="absolute inset-0 rounded-full logo-loader-ring-slow p-[3px]" aria-hidden>
          <div
            className="h-full w-full rounded-full border border-dashed"
            style={{ borderColor: "rgba(22, 163, 74, 0.2)" }}
          />
        </div>
        <div className="absolute inset-0 rounded-full logo-loader-ring p-1" aria-hidden />
        <div
          className="relative z-10 logo-loader-logo rounded-full p-1 shadow-sm"
          style={{ backgroundColor: "rgba(255, 255, 255, 0.8)" }}
        >
          <img
            src="/logo-spin.png"
            alt="Dine n Me"
            width={72}
            height={72}
            decoding="sync"
            fetchPriority="high"
            className="object-contain"
            style={{ width: 72, height: 72 }}
          />
        </div>
      </div>

      <div className="splash-text-enter" style={{ marginTop: 32, textAlign: "center" }}>
        <p
          style={{
            fontSize: 20,
            fontWeight: 600,
            letterSpacing: "0.025em",
            color: "#166534",
            margin: 0,
          }}
        >
          Dine n Me
        </p>
        <p
          style={{
            marginTop: 6,
            fontSize: 14,
            color: "#737373",
            marginBottom: 0,
          }}
        >
          Loading attendance system...
        </p>
      </div>
    </div>
  );
}
