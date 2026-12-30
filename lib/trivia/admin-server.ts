import "server-only";
import { getTriviaDb, triviaConfigured } from "./db-server";
import { getAuth } from "@/lib/auth/server";

export { triviaConfigured };
export async function getAdmin() {
  if (!triviaConfigured() || !process.env.SNXL_TRIVIA_ADMIN_EMAIL) return null;
  const user=(await getAuth().getSession()).data?.user;
  if (!user?.id || !user.emailVerified || user.email.toLowerCase()!==process.env.SNXL_TRIVIA_ADMIN_EMAIL.trim().toLowerCase()) return null;
  const {sql,schema,mode}=getTriviaDb();
  const provider=await sql`SELECT EXISTS (SELECT 1 FROM neon_auth.account WHERE "userId"=${user.id} AND "providerId"='google') AS google`;
  return provider[0].google ? {sql,schema,mode} : null;
}
