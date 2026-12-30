import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/ui/Container";
import TimedShootout from "@/components/trivia/TimedShootout";
import { authIsConfigured, getAuth } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Timed Nerd Shootout — Private Test", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ShootoutPage() {
  if (process.env.VERCEL_ENV !== "preview" || !authIsConfigured()) notFound();
  const session = await getAuth().getSession();
  const verified = Boolean(session.data?.user?.emailVerified && session.data.user.id);
  return <section className="challenge-sky bg-space text-cream">
    <Container className="max-w-2xl py-10 md:py-16">
      <p className="eyebrow text-lime">Private preview · No prizes</p>
      <h1 className="mt-3 font-display text-3xl uppercase sm:text-5xl">The Nerd Shootout</h1>
      <p className="mb-6 mt-3 text-silver">Five questions. Twelve seconds per question. One shot. This uses a separate sample question bank and does not count as a contest entry.</p>
      {verified ? <TimedShootout /> : <div className="rounded-lg border border-panel bg-charcoal p-6">
        <p className="mb-4">Sign in with Google to test the one-attempt rule.</p>
        <Link href="/challenge/sign-in" className="inline-block rounded bg-lime px-5 py-3 font-bold text-ink">Sign in with Google</Link>
      </div>}
      <div className="mt-6 flex flex-wrap gap-4 text-sm">
        <Link href="/challenge" className="underline hover:text-lime">Back to untimed practice</Link>
        <Link href="/challenge/sign-in" className="underline hover:text-lime">Your test account</Link>
      </div>
    </Container>
  </section>;
}
