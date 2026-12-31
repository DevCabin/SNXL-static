import "server-only";
import { cache } from "react";
import { getPrizeByHandle } from "@/lib/catalog";
import { getTriviaDb, triviaConfigured } from "./db-server";
import { contestEntryEnabled, triviaMode, validRoundId } from "./mode";
import { getRoundStatus, type PublicRound } from "./public-round";

// Only public schedule metadata is retrieved. Drafts, questions, accounts,
// and the isolated test database never contribute to public announcements.
export const getPublicRound = cache(async (): Promise<PublicRound | null> => {
  if (triviaMode() !== "production" || !contestEntryEnabled() || !triviaConfigured()) return null;
  try {
    const approved = (process.env.SNXL_TRIVIA_APPROVED_PRIZES || "").split(",").map(v => v.trim()).filter(Boolean);
    if (!approved.length) return null;
    const { sql, schema } = getTriviaDb();
    const rows = await sql`SELECT id,title,prize_handle AS prize,opens_at AS opens,closes_at AS closes,clock_timestamp() AS now
      FROM ${schema}.rounds WHERE scheduled AND closes_at>clock_timestamp()
      ORDER BY opens_at ASC LIMIT 1`;
    const row = rows[0];
    if (!row || !validRoundId(row.id, "production") || !approved.includes(row.prize) || !getPrizeByHandle(row.prize)) return null;
    const opens = new Date(row.opens).toISOString(), closes = new Date(row.closes).toISOString();
    const status = getRoundStatus(opens, closes, new Date(row.now).getTime());
    return status ? { id:row.id, title:row.title, prize:row.prize, opens, closes, status } : null;
  } catch {
    // Keep the catalog and practice accessible if the contest database is offline.
    return null;
  }
});
