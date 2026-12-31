export type PublicRound = {
  id: string;
  title: string;
  prize: string;
  opens: string;
  closes: string;
  status: "upcoming" | "open" | "ending";
};

export function getRoundStatus(opens: string, closes: string, now: number): PublicRound["status"] | null {
  const start = Date.parse(opens), end = Date.parse(closes);
  if (!Number.isFinite(now) || !Number.isFinite(start) || !Number.isFinite(end) || end <= start || now >= end) return null;
  if (now < start) return "upcoming";
  return now + 60_000 <= end ? "open" : "ending";
}
