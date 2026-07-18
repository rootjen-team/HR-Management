import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SplashScreenStatic } from "@/components/brand/splash-screen-static";
import { AppSerwistProvider } from "@/components/serwist-provider";

const inter = Inter({ subsets: ["latin"] });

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
      { url: "/icons/app-icon-full-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/app-icon-full-512.png", sizes: "512x512", type: "image/png" },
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
    { media: "(prefers-color-scheme: light)", color: "#ecfdf5" },
    { media: "(prefers-color-scheme: dark)", color: "#052e16" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className="bg-[#ecfdf5] dark:bg-gray-950">
      <head>
        <link rel="preload" href="/logo-spin.png" as="image" />
        {/* Hide web splash before paint when opened as installed PWA (native splash already shown). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=window.matchMedia("(display-mode: standalone)").matches||window.matchMedia("(display-mode: minimal-ui)").matches||!!window.navigator.standalone;if(s)document.documentElement.classList.add("pwa-standalone");}catch(e){}})();`,
          }}
        />
      </head>
      <body className={inter.className}>
        <SplashScreenStatic />
        <AppSerwistProvider>
          <Providers>{children}</Providers>
        </AppSerwistProvider>
      </body>
    </html>
  );
}
