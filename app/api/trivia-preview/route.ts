import { neon } from "@neondatabase/serverless";
import { authIsConfigured, getAuth } from "@/lib/auth/server";
import type { RoundAction, RoundState } from "@/lib/trivia/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const response = (data: unknown, status = 200) => Response.json(data, {
  status, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" },
});

function readAction(value: unknown): RoundAction | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (v.action === "status" || v.action === "start") return { action: v.action };
  if (v.action === "answer" && typeof v.position === "number" && Number.isInteger(v.position) &&
      v.position >= 1 && v.position <= 5 && typeof v.questionId === "string" &&
      /^[a-z0-9-]{1,40}$/.test(v.questionId) && typeof v.optionId === "string" &&
      /^[a-z0-9-]{1,20}$/.test(v.optionId)) {
    return { action: "answer", position: v.position, questionId: v.questionId, optionId: v.optionId };
  }
  return null;
}

export async function POST(request: Request) {
  if (process.env.VERCEL_ENV !== "preview" || !authIsConfigured() || !process.env.DATABASE_URL) {
    return response({ error: "Private preview unavailable." }, 404);
  }
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      !request.headers.get("content-type")?.startsWith("application/json")) {
    return response({ error: "Invalid request." }, 403);
  }
  try {
    const session = await getAuth().getSession();
    const user = session.data?.user;
    if (!user?.id || !user.emailVerified) return response({ error: "Sign in with a verified Google account first." }, 401);
    // Read bounded JSON; reject large/invalid inputs. Only session identity is authoritative.
    const raw = await request.text();
    if (raw.length > 1024) return response({ error: "Invalid request." }, 400);
    let action: RoundAction | null; let round: string;
    try { const parsed=JSON.parse(raw); action=readAction(parsed); round=parsed.roundId||"private-preview-001"; } catch { return response({error:"Invalid request."},400); }
    if (!action || typeof round!=="string" || (round!=="private-preview-001" && !/^preview-[0-9a-f-]{36}$/.test(round))) return response({ error: "Invalid request." }, 400);
    const sql = neon(process.env.DATABASE_URL);
    // Restrict entry to a verified account actually linked to Google.
    const provider = await sql`SELECT EXISTS (
      SELECT 1 FROM neon_auth.account WHERE "userId" = ${user.id} AND "providerId" = 'google'
    ) AS google`;
    if (!provider[0].google) return response({ error: "A Google-linked account is required." }, 403);
    const chosen=await sql`SELECT id FROM snxl_trivia_preview.rounds WHERE id=${round} AND scheduled`;
    if (!chosen.length) return response({ error: "Round unavailable." }, 404);
    await sql`SELECT snxl_trivia_preview.settle(${round})`;
    const result = await sql`SELECT snxl_trivia_preview.play(
      ${round}, ${user.id}, ${action.action},
      ${action.action === "answer" ? action.position : null}::integer,
      ${action.action === "answer" ? action.questionId : null}::text,
      ${action.action === "answer" ? action.optionId : null}::text
    ) AS state`;
    return response(result[0].state as RoundState);
  } catch {
    return response({ error: "The preview is temporarily unavailable. Please retry." }, 503);
  }
}
