import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { AppProvider } from "@/components/store/app-store";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "MILITARIS (demo)", template: "%s · MILITARIS (demo)" },
  description: "Demostración de gestiones administrativas cotidianas con datos 100% ficticios.",
  applicationName: "MILITARIS",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "MILITARIS", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/icons/icono.svg", type: "image/svg+xml" },
      { url: "/icons/icono-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#35502f",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className="min-h-dvh">
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
