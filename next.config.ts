import type { NextConfig } from "next";

/** Set by scripts/build-android.mjs: the game is exported as static files that ship inside an app. */
const inApp = process.env.CAPACITOR_BUILD === "android";

const shared: NextConfig = {
  env: {
    NEXT_PUBLIC_BLOBS_APP: inApp ? (process.env.BLOBS_APP ?? "handheld") : "web",
    NEXT_PUBLIC_API_BASE: inApp ? (process.env.API_BASE_URL ?? "") : "",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

/** Where the Android apps' pages are served from. They call this site's API from another origin. */
const APP_ORIGINS = ["https://localhost", "http://localhost", "capacitor://localhost"];

const web: NextConfig = {
  ...shared,
  // let phones on the local network load dev assets (otherwise the page never hydrates)
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.local"],
  cacheComponents: true,
  partialPrefetching: true,
  // Players are identified by a header the app sends, never a cookie, so this exposes no ambient login.
  headers: async () =>
    APP_ORIGINS.map((origin) => ({
      source: "/api/rooms/:path*",
      has: [{ type: "header" as const, key: "origin", value: origin }],
      headers: [
        { key: "Access-Control-Allow-Origin", value: origin },
        { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
        { key: "Access-Control-Allow-Headers", value: "Content-Type, X-Player-Secret" },
        { key: "Access-Control-Max-Age", value: "86400" },
        { key: "Vary", value: "Origin" },
      ],
    })),
};

const exported: NextConfig = {
  ...shared,
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  // CI type-checks the whole project. Here the server routes are missing, and their tests with them.
  typescript: { ignoreBuildErrors: true },
};

export default inApp ? exported : web;
