import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/** Domaines des pochettes Spotify et Deezer. */
const IMAGE_HOSTS = [
  "i.scdn.co",
  "is1-ssl.mzstatic.com",
  "image-cdn-ak.spotifycdn.com",
  "image-cdn-fa.spotifycdn.com",
  "mosaic.scdn.co",
  "cdn-images.dzcdn.net",
  "e-cdns-images.dzcdn.net",
];

const csp = [
  "default-src 'self'",
  // Next.js injecte des scripts inline pour l'hydratation
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://va.vercel-scripts.com https://js-cdn.music.apple.com`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${IMAGE_HOSTS.map((h) => `https://${h}`).join(" ")}`,
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws:" : ""} https://vitals.vercel-insights.com https://*.apple.com`,
  // MusicKit JS ouvre l'autorisation Apple dans une fenêtre et peut utiliser une iframe
  "frame-src https://*.apple.com",
  "frame-ancestors 'none'",
  "form-action 'self' https://accounts.spotify.com",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: IMAGE_HOSTS.map((hostname) => ({ protocol: "https" as const, hostname })),
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
