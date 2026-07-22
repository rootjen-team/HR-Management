/// <reference lib="esnext" />
/// <reference lib="webworker" />
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

function entryUrl(entry: PrecacheEntry | string): string {
  return typeof entry === "string" ? entry : entry.url;
}

/**
 * Installable PWA without breaking App Router soft navigations.
 * - Precache only offline shell + brand assets (never HTML routes or JS chunks)
 * - NetworkOnly for navigations, RSC, API, and /_next (browser HTTP cache still applies)
 */
const precacheEntries = (self.__SW_MANIFEST || []).filter((entry) => {
  const url = entryUrl(entry);
  // Platform PWA assets only — do not precache tenant uploads under /uploads/
  return url === "/~offline" || url.startsWith("/icons/") || /^\/logo[^/]*$/.test(url) || url.startsWith("/logo");
});

const serwist = new Serwist({
  precacheEntries,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: [
    {
      matcher: ({ request, sameOrigin }) =>
        sameOrigin &&
        (request.mode === "navigate" ||
          request.destination === "document" ||
          request.headers.get("RSC") === "1" ||
          request.headers.get("Next-Router-Prefetch") === "1"),
      handler: new NetworkOnly(),
    },
    {
      matcher: ({ url: { pathname }, sameOrigin }) =>
        sameOrigin && (pathname.startsWith("/api/") || pathname.startsWith("/_next/")),
      handler: new NetworkOnly(),
    },
  ],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.mode === "navigate";
        },
      },
    ],
  },
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => !key.includes("precache")).map((key) => caches.delete(key))
      );
    })()
  );
});

serwist.addEventListeners();
