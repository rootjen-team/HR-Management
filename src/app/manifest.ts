import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/login",
    name: "Dine n Me",
    short_name: "Dine n Me",
    description: "QR-based attendance management system for Dine n Me",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait",
    background_color: "#f0fdf4",
    theme_color: "#f0fdf4",
    categories: ["business", "productivity"],
    icons: [
      // `any` icons drive the Android OS launch splash — match web loader colors.
      {
        src: "/icons/splash-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/splash-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      // Maskable icons stay as the home-screen / adaptive launcher art.
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
