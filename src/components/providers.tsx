"use client";

import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/toaster";
import { SplashScreen } from "@/components/brand/splash-screen";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <SplashScreen />
      {children}
      <Toaster />
    </ThemeProvider>
  );
}
