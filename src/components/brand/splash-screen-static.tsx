import { cn } from "@/lib/utils";

export const APP_SPLASH_ID = "app-splash";

export function SplashScreenStatic() {
  return (
    <div
      id={APP_SPLASH_ID}
      className={cn(
        "fixed inset-0 z-[200] flex flex-col items-center justify-center",
        "bg-gradient-to-br from-green-50 via-emerald-50 to-green-100",
        "dark:from-gray-950 dark:via-gray-900 dark:to-emerald-950/30",
        "transition-opacity duration-500 ease-out"
      )}
    >
      <div className="relative flex items-center justify-center" style={{ width: 112, height: 112 }}>
        <div
          className="absolute inset-0 rounded-full bg-primary/10 logo-loader-glow"
          aria-hidden
        />
        <div className="absolute inset-0 rounded-full logo-loader-ring-slow p-[3px]" aria-hidden>
          <div className="h-full w-full rounded-full border border-primary/20 border-dashed" />
        </div>
        <div className="absolute inset-0 rounded-full logo-loader-ring p-1" aria-hidden />
        <div className="relative z-10 logo-loader-logo rounded-full bg-background/80 p-1 shadow-sm">
          {/* Plain img so the logo paints immediately on PWA cold start */}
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

      <div className="mt-8 text-center splash-text-enter">
        <p className="text-xl font-semibold tracking-wide text-green-800 dark:text-green-300">
          Dine n Me
        </p>
        <p className="mt-1.5 text-sm text-muted-foreground">Loading attendance system...</p>
      </div>
    </div>
  );
}
