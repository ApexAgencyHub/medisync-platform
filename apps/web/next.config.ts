import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(process.env.NEXT_STANDALONE === "1" ? { output: "standalone" as const } : {}),
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "@medisync/contracts",
      "@medisync/country-packs",
    ],
  },
  transpilePackages: [
    "@medisync/contracts",
    "@medisync/country-packs",
    "@medisync/design-tokens",
  ],
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 3600,
  },
  async headers() {
    const publicApiRaw = process.env.NEXT_PUBLIC_API_URL?.trim() ?? "";
    let apiOrigin = "";
    let wsOrigin = "";
    let isLoopbackApi = false;
    let isHttpsApi = false;
    if (publicApiRaw) {
      try {
        const parsed = new URL(publicApiRaw);
        apiOrigin = parsed.origin;
        wsOrigin = `${parsed.protocol === "https:" ? "wss:" : "ws:"}//${parsed.host}`;
        isHttpsApi = parsed.protocol === "https:";
        isLoopbackApi =
          parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
      } catch {
        // Ignore malformed optional NEXT_PUBLIC_API_URL during static analysis
      }
    }

    const loopbackS3Origins = isLoopbackApi
      ? ["http://127.0.0.1:9010", "http://localhost:9010"]
      : [];
    const imgSrcList = [
      "'self'",
      "data:",
      "blob:",
      "https:",
      ...(apiOrigin ? [apiOrigin] : []),
      ...loopbackS3Origins,
    ];
    const connectSrcList = [
      "'self'",
      "https:",
      "wss:",
      "https://accounts.google.com",
      ...(apiOrigin ? [apiOrigin] : []),
      ...(wsOrigin ? [wsOrigin] : []),
      ...loopbackS3Origins,
    ];

    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
      ...(process.env.NODE_ENV === "production" && isHttpsApi
        ? [
            {
              key: "Strict-Transport-Security",
              value: "max-age=31536000; includeSubDomains",
            },
          ]
        : []),
      {
        key: "Permissions-Policy",
        value: "camera=(self), microphone=(self), geolocation=(self)",
      },
      ...(process.env.NODE_ENV === "production"
        ? [
            {
              key: "Content-Security-Policy",
              value: [
                "default-src 'self'",
                "script-src 'self' 'unsafe-inline' https://accounts.google.com",
                "style-src 'self' 'unsafe-inline'",
                `img-src ${imgSrcList.join(" ")}`,
                "font-src 'self' data: https:",
                `connect-src ${connectSrcList.join(" ")}`,
                "frame-src 'self' https://accounts.google.com",
                "media-src 'self' blob: https:",
                "object-src 'none'",
                "base-uri 'self'",
                "frame-ancestors 'self'",
                "form-action 'self'",
              ].join("; "),
            },
          ]
        : []),
    ];

    return [
      {
        source: "/media/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/brand/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
