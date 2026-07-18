import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { AppSplash } from "@/components/brand/app-splash";
import { AppSerwistProvider } from "@/components/serwist-provider";

const APP_NAME = "Dine n Me";
const APP_DEFAULT_TITLE = "Dine n Me - QR Attendance";
const APP_TITLE_TEMPLATE = "%s | Dine n Me";
const APP_DESCRIPTION = "QR-based attendance management system for Dine n Me";

export const metadata: Metadata = {
  applicationName: APP_NAME,
  title: {
    default: APP_DEFAULT_TITLE,
    template: APP_TITLE_TEMPLATE,
  },
  description: APP_DESCRIPTION,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: APP_NAME,
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f0fdf4" },
    { media: "(prefers-color-scheme: dark)", color: "#052e16" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap"
          rel="stylesheet"
        />
        <link rel="preload" href="/logo-spin.png" as="image" />
        {/* Skip splash flash on revisit before body paints */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(sessionStorage.getItem("dine-n-me-splash-shown")==="1")document.documentElement.classList.add("splash-done")}catch(e){}`,
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <AppSplash />
        <AppSerwistProvider>
          <Providers>{children}</Providers>
        </AppSerwistProvider>
      </body>
    </html>
  );
}
