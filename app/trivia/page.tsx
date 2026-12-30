import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Weekly Nerd Challenge",
  description: "Learn about ShirtNerdXL's upcoming free weekly Star Trek and Star Wars trivia challenge.",
  alternates: { canonical: "/trivia" },
};

export default function TriviaAboutPage() {
  return (
    <>
      <section className="bg-charcoal text-white">
        <Container className="max-w-4xl py-16 text-center md:py-24">
          <p className="text-sm font-bold uppercase tracking-widest text-lime">Coming soon · Free to play</p>
          <h1 className="mt-4 font-display text-4xl uppercase leading-tight sm:text-6xl">Weekly Nerd Challenge</h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-white/85">
            Two universes. One challenge. Put your Star Trek and Star Wars knowledge to the test in a timed five-question trivia game from ShirtNerdXL.
          </p>
          <p className="mt-5 font-bold text-lime">Official contest entries are not open yet.</p>
        </Container>
      </section>
      <Container className="max-w-4xl py-12 md:py-16">
        <h2 className="font-display text-3xl uppercase tracking-tight">How it works</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            ["1. Sign in", "When official entries open, sign in with Google to verify your account and limit entries."],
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
          <p>The planned challenge is free, with no purchase necessary. Round dates, eligibility, prizes and official rules will be published before entries open. No official entries are being accepted on this page.</p>
          <p>
            Read our <Link className="font-bold underline" href="/privacy-policy">Privacy Policy</Link> and{' '}
            <Link className="font-bold underline" href="/terms-of-service">Terms of Service</Link>. Questions?{' '}
            <Link className="font-bold underline" href="/contact">Contact ShirtNerdXL</Link>.
          </p>
          <div className="pt-4"><Button href="/designs">Browse the nerd shop</Button></div>
        </div>
      </Container>
    </>
  );
}
