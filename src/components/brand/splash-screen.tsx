"use client";

import { useEffect, useState } from "react";
import { LogoLoader } from "@/components/brand/logo-loader";
import { cn } from "@/lib/utils";

export function SplashScreen() {
  const [visible, setVisible] = useState(true);
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFadeOut(true), 1700);
    const hideTimer = setTimeout(() => setVisible(false), 2200);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-[200] flex flex-col items-center justify-center",
        "bg-gradient-to-br from-green-50 via-emerald-50 to-green-100",
        "dark:from-gray-950 dark:via-gray-900 dark:to-emerald-950/30",
        "transition-opacity duration-500 ease-out",
        fadeOut ? "opacity-0 pointer-events-none" : "opacity-100"
      )}
    >
      <LogoLoader size="lg" showLabel={false} />

      <div className="mt-8 text-center splash-text-enter">
        <p className="text-xl font-semibold tracking-wide text-green-800 dark:text-green-300">
          Dine n Me
        </p>
        <p className="text-sm text-muted-foreground mt-1.5">Loading attendance system...</p>
      </div>
    </div>
  );
}
