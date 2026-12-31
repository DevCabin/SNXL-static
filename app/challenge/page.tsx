import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import { triviaMode } from "@/lib/trivia/mode";
import { getPublicRound } from "@/lib/trivia/public-round-server";
import { centralDisplay } from "@/lib/trivia/admin-types";
import QuizPlayer from "@/components/trivia/QuizPlayer";

export const metadata: Metadata = {
  title: "Weekly Nerd Challenge — Practice",
  description: "Try five Star Trek and Star Wars trivia questions in ShirtNerdXL's free practice round.",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";
export default async function ChallengePage() {
  const isPreview=triviaMode()==="preview";
  const round = await getPublicRound();
  const canEnter = round?.status === "open" || round?.status === "ending";
  return <section className="challenge-sky bg-space text-cream">
    <Container className="relative max-w-3xl py-10 md:py-16">
      <p className="eyebrow text-lime">ShirtNerdXL · Practice round 001</p>
      <h1 className="mt-3 font-display text-3xl uppercase tracking-tight sm:text-5xl">The Nerd Challenge</h1>
      <p className="mb-8 mt-3 leading-relaxed text-silver">Five questions. No timer. No prizes or official entries in practice.</p>
      {isPreview&&<div className="mb-6 rounded border border-panel bg-charcoal px-4 py-3 text-sm">
        <Link href="/challenge/sign-in" className="font-bold text-lime underline underline-offset-4">Test Google sign-in →</Link>
        <Link href="/challenge/shootout" className="ml-4 font-bold text-lime underline underline-offset-4">Try the timed shootout preview →</Link>
      </div>}
      {round&&<div className="mb-6 rounded border border-lime bg-charcoal px-4 py-3 text-sm">{round.title} · {round.status === "upcoming" ? "Opens " + centralDisplay(round.opens) : "Closes " + centralDisplay(round.closes)} {canEnter&&<Link href={`/challenge/shootout?round=${encodeURIComponent(round.id)}`} className="ml-2 font-bold text-lime underline">{round.status === "ending" ? "Resume your attempt" : "Enter the official timed challenge"} →</Link>}</div>}
      <QuizPlayer />
    </Container>
  </section>;
}
