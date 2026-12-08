import catalog from "@/data/catalog.json";
import { handlePilotQuote } from "@/lib/gelato-quote.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handlePilotQuote(request, { env: process.env, catalog, swedenQuoteAddress: undefined });
}
