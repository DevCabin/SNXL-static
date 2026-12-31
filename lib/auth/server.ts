import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";

export function authIsConfigured() {
  // Preview behavior stays unchanged. Production sign-in stays off until the
  // launch gate is intentionally configured on Vercel.
  const authEnabled = process.env.VERCEL_ENV !== "production" ||
    process.env.SNXL_TRIVIA_AUTH_ENABLED === "1";
  return authEnabled && Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET);
}

let instance: ReturnType<typeof createNeonAuth> | undefined;

export function getAuth() {
  if (!authIsConfigured()) throw new Error("Authentication is not configured.");
  if (!instance) {
    instance = createNeonAuth({
      baseUrl: process.env.NEON_AUTH_BASE_URL!,
      cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
      logLevel: "warn",
    });
  }
  return instance;
}
