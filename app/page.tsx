import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import SectionTitle from "@/components/ui/SectionTitle";
import ProductGrid from "@/components/ProductGrid";
import ChallengeHero from "@/components/trivia/ChallengeHero";
import PrizeFeature from "@/components/trivia/PrizeFeature";
import HowToPlay from "@/components/trivia/HowToPlay";
import { getByHandle, getFeatured, getPrizeByHandle } from "@/lib/catalog";
import { getPublicRound } from "@/lib/trivia/public-round-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "ShirtNerdXL — Nerd Trivia & Graphic Tees up to 5XL" },
  description: "Test your Star Trek and Star Wars knowledge in the Weekly Nerd Challenge, then browse graphic tees up to 5XL.",
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const round = await getPublicRound();
  const featured = getFeatured().slice(0, 4);
  const prize = round ? getPrizeByHandle(round.prize) : getByHandle("legonaut-totally-qualified-for-space");
  return (
    <>
      <ChallengeHero round={round} />
      <section className="border-y border-ink/10 bg-lime text-ink">
        <Container className="grid grid-cols-1 divide-y divide-ink/20 py-4 text-center sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {["Star Trek × Star Wars", round ? "Free contest · No purchase" : "Free practice · No signup", "Graphic tees up to 5XL"].map(label => <p key={label} className="px-2 py-2 font-mono text-xs font-bold uppercase tracking-wide">{label}</p>)}
        </Container>
      </section>
      {prize && <Container className="py-12 md:py-16"><PrizeFeature product={prize} official={!!round}/></Container>}
      <section className="bg-space py-12 text-cream md:py-16">
        <Container>
          <p className="eyebrow text-cyan">Your mission briefing</p>
          <SectionTitle className="mt-2">How it works</SectionTitle>
          <div className="mt-7"><HowToPlay official={!!round}/></div>
          <Link href="/how-to-win" className="mt-6 inline-block font-mono text-sm font-bold text-lime underline underline-offset-4">Read the contest rules →</Link>
        </Container>
      </section>
      <section className="py-12 md:py-16">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="eyebrow text-deepred">Wear your obsession</p><SectionTitle className="mt-2">Nerd shop</SectionTitle><p className="mt-3 max-w-xl text-ink/75">Original graphic tees, retro humor and big nerd energy. Browse all designs and request your preferred size and color.</p></div>
            <Link href="/designs" className="arcade-button bg-space text-cream hover:bg-charcoal">All designs →</Link>
          </div>
          <div className="mt-7"><ProductGrid products={featured}/></div>
        </Container>
      </section>
      <section className="border-y border-ink/15 bg-white py-10 md:py-14">
        <Container className="grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
          <div><p className="eyebrow text-deepred">Hall of fame · Coming soon</p><SectionTitle className="mt-2">Nerd legends go here.</SectionTitle><p className="mt-3 max-w-2xl text-ink/75">No official winners yet. Once the contest opens, completed challenges and answer explanations will live in the archive.</p></div>
          <Link href="/challenges" className="arcade-button border border-ink text-ink hover:bg-cream">Past challenges →</Link>
        </Container>
      </section>
      <section className="py-12">
        <Container className="flex flex-wrap items-center justify-between gap-5">
          <div><p className="font-display text-2xl uppercase">Great jokes don't stop at XL.</p><p className="mt-2 text-ink/75">Request your shirt online. We'll confirm availability, shipping and payment before printing.</p></div>
          <Link href="/how-ordering-works" className="font-mono text-sm font-bold underline underline-offset-4 hover:text-deepred">How shirt requests work →</Link>
        </Container>
      </section>
    </>
  );
}
