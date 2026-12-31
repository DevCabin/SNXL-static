import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";

import { getPublicRound } from "@/lib/trivia/public-round-server";
import { centralDisplay } from "@/lib/trivia/admin-types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Weekly Nerd Challenge",
  description: "Learn about ShirtNerdXL's free weekly Star Trek and Star Wars trivia challenge.",
  alternates: { canonical: "/trivia" },
};

export default async function TriviaAboutPage() {
  const round = await getPublicRound();
  const enter = round?.status === "open" || round?.status === "ending";
  return (
    <>
      <section className="bg-charcoal text-white">
        <Container className="max-w-4xl py-16 text-center md:py-24">
          <p className="text-sm font-bold uppercase tracking-widest text-lime">{round?.status === "open" ? "Official round open" : round?.status === "ending" ? "Round ending" : round ? "Next round scheduled" : "Free practice available"}</p>
          <h1 className="mt-4 font-display text-4xl uppercase leading-tight sm:text-6xl">Weekly Nerd Challenge</h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-white/85">
            Two universes. One challenge. Put your Star Trek and Star Wars knowledge to the test in a timed five-question trivia game from ShirtNerdXL.
          </p>
          <p className="mt-5 font-bold text-lime">{round ? <>{round.title} · {round.status === "upcoming" ? "Opens " + centralDisplay(round.opens) : "Closes " + centralDisplay(round.closes)}</> : "No official contest is open right now."}</p>
        </Container>
      </section>
      <Container className="max-w-4xl py-12 md:py-16">
        <h2 className="font-display text-3xl uppercase tracking-tight">How it works</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            ["1. Sign in", "Sign in with Google to verify your account and limit entries when the official round opens."],
            ["2. Play", "Answer five timed questions without outside assistance. The game records your answers and score."],
            ["3. See the results", "Eligible entries are ranked by score and then earliest recorded finish, with winners reviewed before prizes are awarded."],
          ].map(([title, body]) => (
            <li key={title} className="rounded-lg border border-ink/15 bg-white p-5">
              <h3 className="font-display text-lg uppercase">{title}</h3>
              <p className="mt-3 text-sm leading-7">{body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10 space-y-4 text-sm leading-7">
          <h2 className="font-display text-2xl uppercase">Your account and privacy</h2>
          <p>Google sign-in is for trivia participation, not shopping or marketing. We use your basic Google account identity, name and email to authenticate you, administer entries and contact eligible winners. We do not access your Gmail or Drive contents. Sign-in will not be required to browse our store.</p>
          <p>Official challenges are free, with no purchase necessary. Eligibility, timing and prizes are described in the official rules. Practice is always available separately.</p>
          <p>
            Read our <Link className="font-bold underline" href="/privacy-policy">Privacy Policy</Link> and{' '}
            <Link className="font-bold underline" href="/terms-of-service">Terms of Service</Link>. Questions?{' '}
            <Link className="font-bold underline" href="/contact">Contact ShirtNerdXL</Link>.
          </p>
          <div className="flex flex-wrap gap-4 pt-4"><Button href={enter && round ? `/challenge/shootout?round=${encodeURIComponent(round.id)}` : "/challenge"}>{round?.status === "open" ? "Enter the challenge" : round?.status === "ending" ? "Resume challenge" : "Play practice trivia"}</Button><Button href="/how-to-win">Official rules</Button><Button href="/designs">Browse the nerd shop</Button></div>
        </div>
      </Container>
    </>
  );
}
