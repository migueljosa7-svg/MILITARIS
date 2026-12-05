import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Identifica cada compilación para renovar la caché del service worker.
  env: { NEXT_PUBLIC_VERSION_APP: Date.now().toString(36) },
  turbopack: {
    // Fija la raíz del proyecto aunque existan otros lockfiles en carpetas superiores.
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // El navegador bloquea la geolocalización: la demo nunca usa GPS real.
          { key: "Permissions-Policy", value: "geolocation=(), microphone=()" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
