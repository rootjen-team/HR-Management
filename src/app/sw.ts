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
 * Do NOT precache Next.js JS/CSS chunks or HTML routes.
 * Precached hashed chunks + runtime RSC/HTML caches are what break
 * App Router soft navigations ("This page couldn't load") after deploys.
 * Keep only offline shell + static brand assets for installability.
 */
const precacheEntries = (self.__SW_MANIFEST || []).filter((entry) => {
  const url = entryUrl(entry);
  if (url === "/~offline") return true;
  if (url.startsWith("/icons/")) return true;
  if (url.startsWith("/logo")) return true;
  return false;
});

const serwist = new Serwist({
  precacheEntries,
  skipWaiting: true,
  clientsClaim: true,
  // Preload + App Router RSC have caused flaky navigations in standalone PWAs.
  navigationPreload: false,
  // Never cache documents, RSC flights, or API — always hit the network.
  runtimeCaching: [
    {
      matcher: ({ request, sameOrigin }) =>
        sameOrigin &&
        (request.mode === "navigate" ||
          request.headers.get("RSC") === "1" ||
          request.destination === "document"),
      handler: new NetworkOnly(),
    },
    {
      matcher: ({ url: { pathname }, sameOrigin }) =>
        sameOrigin && pathname.startsWith("/api/"),
      handler: new NetworkOnly(),
    },
    {
      matcher: ({ url: { pathname }, sameOrigin }) =>
        sameOrigin && pathname.startsWith("/_next/"),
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

// Drop legacy runtime caches from older Serwist configs (pages-rsc, next-static-js, etc.).
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => !key.includes("precache"))
          .map((key) => caches.delete(key))
      );
    })()
  );
});

serwist.addEventListeners();
