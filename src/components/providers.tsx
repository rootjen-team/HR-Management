"use client";

import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/toaster";
import { SplashScreen } from "@/components/brand/splash-screen";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <SplashScreen />
      {children}
      <Toaster />
    </ThemeProvider>
  );
}
