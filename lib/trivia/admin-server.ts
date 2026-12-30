import "server-only";
import { neon } from "@neondatabase/serverless";
import { authIsConfigured, getAuth } from "@/lib/auth/server";

export function previewConfigured() {
  return process.env.VERCEL_ENV === "preview" && authIsConfigured() && Boolean(process.env.DATABASE_URL);
}
export async function getAdmin() {
  if (!previewConfigured() || !process.env.SNXL_TRIVIA_ADMIN_EMAIL) return null;
  const user=(await getAuth().getSession()).data?.user;
  if (!user?.id || !user.emailVerified || user.email.toLowerCase()!==process.env.SNXL_TRIVIA_ADMIN_EMAIL.trim().toLowerCase()) return null;
  const sql=neon(process.env.DATABASE_URL!);
  const provider=await sql`SELECT EXISTS (SELECT 1 FROM neon_auth.account WHERE "userId"=${user.id} AND "providerId"='google') AS google`;
  return provider[0].google ? {sql} : null;
}
