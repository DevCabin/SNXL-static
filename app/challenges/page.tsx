import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";

export const metadata: Metadata = { title: "Past Challenges", robots: { index: false, follow: true } };

export default function PastChallengesPage() {
  return <Container className="py-14 md:py-20">
    <p className="eyebrow text-deepred">Challenge archive</p>
    <h1 className="mt-3 font-display text-3xl uppercase sm:text-5xl">Past challenges</h1>
    <div className="mt-8 rounded-lg border border-panel bg-space p-7 text-cream">
      <p className="eyebrow text-cyan">Awaiting first transmission</p>
      <h2 className="mt-3 font-display text-2xl uppercase">No official rounds yet</h2>
      <p className="mt-3 max-w-xl leading-relaxed text-silver">Completed weekly rounds and their answer explanations will appear here after the real contest launches. In the meantime, test your knowledge in the practice round.</p>
      <Link href="/challenge" className="arcade-button mt-6 bg-lime text-ink hover:bg-lime-dark">Play practice →</Link>
    </div>
  </Container>;
}
