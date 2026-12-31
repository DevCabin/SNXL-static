import { getTriviaDb, triviaConfigured } from "@/lib/trivia/db-server";
import { contestEntryEnabled, validRoundId } from "@/lib/trivia/mode";
import { PILOT_RULES_VERSION } from "@/lib/trivia/rules";
import { readBoundedJson } from "@/lib/trivia/request";
import { getAuth } from "@/lib/auth/server";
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
  if (!triviaConfigured() || !contestEntryEnabled()) {
    return response({ error: "Contest unavailable." }, 404);
  }
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      !request.headers.get("content-type")?.startsWith("application/json")) {
    return response({ error: "Invalid request." }, 403);
  }
  try {
    const session = await getAuth().getSession();
    const user = session.data?.user;
    if (!user?.id || !user.emailVerified) return response({ error: "Sign in with a verified Google account first." }, 401);
    const {sql,schema,mode}=getTriviaDb();
    let action: RoundAction | null; let round: unknown; let acceptedVersion: unknown;
    try {
      const parsed = await readBoundedJson(request,1024) as Record<string,unknown>;
      action=readAction(parsed);
      acceptedVersion=parsed.rulesVersion;
      round=parsed.roundId ?? (mode==='preview'?'private-preview-001':null);
    } catch { return response({error:"Invalid request."},400); }
    if (!action || !validRoundId(round,mode)) return response({error:"Invalid request."},400);
    if (mode==="production" && action.action==="start" && acceptedVersion!==PILOT_RULES_VERSION) return response({error:"Confirm eligibility and accept the current contest rules before starting."},400);
    // Restrict entry to a verified account actually linked to Google.
    const provider = await sql`SELECT EXISTS (
      SELECT 1 FROM neon_auth.account WHERE "userId" = ${user.id} AND "providerId" = 'google'
    ) AS google`;
    if (!provider[0].google) return response({ error: "A Google-linked account is required." }, 403);
    const chosen=await sql`SELECT id FROM ${schema}.rounds WHERE id=${round} AND scheduled`;
    if (!chosen.length) return response({ error: "Round unavailable." }, 404);
    await sql`SELECT ${schema}.settle(${round})`;
    const result = mode==="production" ? await sql`SELECT ${schema}.play_official(
      ${round}, ${user.id}, ${action.action},
      ${action.action === "answer" ? action.position : null}::integer,
      ${action.action === "answer" ? action.questionId : null}::text,
      ${action.action === "answer" ? action.optionId : null}::text,
      ${action.action === "start" ? acceptedVersion : null}::text
    ) AS state` : await sql`SELECT ${schema}.play(
      ${round}, ${user.id}, ${action.action},
      ${action.action === "answer" ? action.position : null}::integer,
      ${action.action === "answer" ? action.questionId : null}::text,
      ${action.action === "answer" ? action.optionId : null}::text
    ) AS state`;
    if(result[0].state?.status==="eligibility_required")return response({error:"Eligibility acceptance is required."},400);
    return response(result[0].state as RoundState);
  } catch {
    return response({ error: "The contest is temporarily unavailable. Please retry." }, 503);
  }
}
