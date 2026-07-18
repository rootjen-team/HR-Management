"use client";

import { SWRConfig } from "swr";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/toaster";
import { SplashScreen } from "@/components/brand/splash-screen";
import { ChunkReloadGuard } from "@/components/chunk-reload-guard";
import { UserActivityRevalidator } from "@/components/user-activity-revalidator";
import { PwaInstallPrompt } from "@/components/pwa-install-prompt";
import { fetcher } from "@/lib/fetcher";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig
      value={{
        fetcher,
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
        revalidateIfStale: false,
        refreshInterval: 0,
        dedupingInterval: 5000,
        keepPreviousData: true,
      }}
    >
      <ThemeProvider>
        <ChunkReloadGuard />
        <UserActivityRevalidator />
        <SplashScreen />
        {children}
        <PwaInstallPrompt />
        <Toaster />
      </ThemeProvider>
    </SWRConfig>
  );
}
