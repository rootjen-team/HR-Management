"use client";

import { useEffect } from "react";

const RELOAD_KEY = "dine-n-me-error-reload";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Soft-nav chunk/flight failures often surface here — one hard reload heals them.
    if (sessionStorage.getItem(RELOAD_KEY) === "1") return;
    sessionStorage.setItem(RELOAD_KEY, "1");
    window.location.reload();
  }, [error]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <h2 className="text-xl font-semibold">This page couldn&apos;t load</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        Reload to try again, or go back.
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          onClick={() => {
            sessionStorage.removeItem(RELOAD_KEY);
            window.location.reload();
          }}
        >
          Reload
        </button>
        <button
          type="button"
          className="rounded-md border px-4 py-2 text-sm font-medium"
          onClick={() => {
            sessionStorage.removeItem(RELOAD_KEY);
            reset();
          }}
        >
          Try again
        </button>
      </div>
    </div>
  );
}
