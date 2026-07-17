"use client";

import { WifiOff } from "lucide-react";
import Image from "next/image";

export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <Image
        src="/logo-full.png"
        alt="Dine n Me"
        width={80}
        height={80}
        className="rounded-2xl"
        priority
      />
      <div className="flex flex-col items-center gap-2">
        <WifiOff className="h-10 w-10 text-muted-foreground" aria-hidden />
        <h1 className="text-xl font-semibold">You&apos;re offline</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Check your internet connection and try again. Cached pages may still be available.
        </p>
      </div>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
      >
        Retry
      </button>
    </div>
  );
}
