"use client";

import { useEffect } from "react";

const RELOAD_KEY = "dine-n-me-chunk-reload";

function isChunkLoadFailure(reason: unknown): boolean {
  if (!reason) return false;

  const message =
    typeof reason === "string"
      ? reason
      : reason instanceof Error
        ? `${reason.name} ${reason.message}`
        : String(reason);

  return /ChunkLoadError|Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module|error loading dynamically imported module/i.test(
    message
  );
}

function reloadOnce() {
  if (sessionStorage.getItem(RELOAD_KEY) === "1") return;
  sessionStorage.setItem(RELOAD_KEY, "1");
  window.location.reload();
}

/**
 * Soft navigations after a deploy can request deleted hashed chunks.
 * Catch that and hard-reload once so the app self-heals (Refresh works today).
 */
export function ChunkReloadGuard() {
  useEffect(() => {
    // Clear anti-loop flags after a healthy load so future deploys can recover again.
    const clearTimer = window.setTimeout(() => {
      sessionStorage.removeItem(RELOAD_KEY);
      sessionStorage.removeItem("dine-n-me-error-reload");
    }, 4000);

    const onError = (event: ErrorEvent) => {
      if (isChunkLoadFailure(event.error) || isChunkLoadFailure(event.message)) {
        event.preventDefault();
        reloadOnce();
      }
    };

    const onRejection = (event: PromiseRejectionEvent) => {
      if (isChunkLoadFailure(event.reason)) {
        event.preventDefault();
        reloadOnce();
      }
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.clearTimeout(clearTimer);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
