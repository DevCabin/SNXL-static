import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";

export function authIsConfigured() {
  return process.env.VERCEL_ENV !== "production" &&
    Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET);
}

let instance: ReturnType<typeof createNeonAuth> | undefined;

export function getAuth() {
  if (!authIsConfigured()) throw new Error("Preview authentication is not configured.");
  if (!instance) {
    instance = createNeonAuth({
      baseUrl: process.env.NEON_AUTH_BASE_URL!,
      cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
      logLevel: "warn",
    });
  }
  return instance;
}
