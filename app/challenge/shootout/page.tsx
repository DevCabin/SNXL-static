import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTriviaDb, triviaConfigured } from "@/lib/trivia/db-server";
import { contestEntryEnabled, validRoundId } from "@/lib/trivia/mode";
import { centralDisplay } from "@/lib/trivia/admin-types";
import { getPrizeByHandle } from "@/lib/catalog";
import Container from "@/components/ui/Container";
import TimedShootout from "@/components/trivia/TimedShootout";
import { getAuth } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Timed Nerd Shootout", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ShootoutPage({searchParams}:{searchParams:Promise<{round?:string}>}) {
  if (!triviaConfigured() || !contestEntryEnabled()) notFound();
  const {sql,schema,mode}=getTriviaDb();
  const isPreview=mode==="preview";
  const session = await getAuth().getSession();
  const verified = Boolean(session.data?.user?.emailVerified && session.data.user.id);
  const param=(await searchParams).round;
  if(param && !validRoundId(param,mode)) notFound();
  const selected=param?await sql`SELECT id,title,prize_handle,opens_at,closes_at,opens_at>clock_timestamp() AS upcoming FROM ${schema}.rounds WHERE id=${param} AND scheduled`:
    await sql`SELECT id,title,prize_handle,opens_at,closes_at,opens_at>clock_timestamp() AS upcoming FROM ${schema}.rounds
      WHERE scheduled AND ((${isPreview} AND id='private-preview-001') OR (opens_at<=clock_timestamp() AND closes_at>clock_timestamp()))
      ORDER BY (id='private-preview-001') ASC,opens_at DESC LIMIT 1`;
  if(!selected.length) return <Container className="max-w-2xl py-16"><h1 className="font-display text-3xl">No round open right now</h1><p className="mt-4">Check back for the next weekly challenge.</p><Link href="/challenge" className="mt-4 inline-block underline">Play practice trivia</Link></Container>;
  const round=selected[0]; const prize=getPrizeByHandle(round.prize_handle);
  return <section className="challenge-sky bg-space text-cream">
    <Container className="max-w-2xl py-10 md:py-16">
      <p className="eyebrow text-lime">{isPreview?"Private preview · No prizes":"Official weekly challenge"}</p>
      <h1 className="mt-3 font-display text-3xl uppercase sm:text-5xl">The Nerd Shootout</h1>
      <p className="mb-6 mt-3 text-silver">Five questions. Twelve seconds per question. One shot. {isPreview?"This uses a separate sample question bank and does not count as a contest entry.":"No purchase necessary."}</p>
      {!isPreview&&<Link className="mb-5 inline-block text-lime underline" href="/how-to-win">Official rules and eligibility →</Link>}
      <div className="mb-5 rounded border border-panel p-4"><h2 className="font-bold">{round.title}</h2><p className="text-sm text-silver">{centralDisplay(round.opens_at)} – {centralDisplay(round.closes_at)}</p>{prize&&<p className="text-sm">{isPreview?"Featured test prize:":"Featured prize:"} {prize.title}{!isPreview&&<> · Approx. retail value ${Math.max(prize.fromPrice,...Object.values(prize.standardPrices)).toFixed(2)} depending on size; standard shipping included. {prize.sizesKnown.length>0&&<>Available sizes listed: {prize.sizesKnown.join(", ")}. </>}{!prize.previewOnly&&<Link className="underline" href={`/products/${prize.handle}`}>See prize shirt</Link>}</>}</p>}</div>
      {!isPreview && round.upcoming ? <div className="rounded-lg border border-panel bg-charcoal p-6"><p className="font-bold">This official round has not opened yet.</p><p className="mt-2">Come back {centralDisplay(round.opens_at)} or play free practice trivia now.</p><Link href="/challenge" className="mt-4 inline-block font-bold text-lime underline">Play practice →</Link></div> : verified ? <TimedShootout roundId={round.id} isPreview={isPreview} /> : <div className="rounded-lg border border-panel bg-charcoal p-6">
        <p className="mb-4">{isPreview?"Sign in with Google to test the one-attempt rule.":"Sign in with Google to enter once per round."}</p>
        <Link href="/challenge/sign-in" className="inline-block rounded bg-lime px-5 py-3 font-bold text-ink">Sign in with Google</Link>
      </div>}
      <div className="mt-6 flex flex-wrap gap-4 text-sm">
        <Link href="/challenge" className="underline hover:text-lime">Back to untimed practice</Link>
        <Link href="/challenge/sign-in" className="underline hover:text-lime">{isPreview?"Your test account":"Your account"}</Link>
      </div>
    </Container>
  </section>;
}
