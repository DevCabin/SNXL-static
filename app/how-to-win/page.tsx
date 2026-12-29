import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import HowToPlay from "@/components/trivia/HowToPlay";

export const metadata: Metadata = { title: "How to Win", robots: { index: false, follow: true } };

export default function HowToWinPage() {
  return <Container className="py-14 md:py-20">
    <p className="eyebrow text-deepred">The game plan · Preview</p>
    <h1 className="mt-3 font-display text-4xl uppercase sm:text-5xl">How to win</h1>
    <p className="mt-4 max-w-2xl text-lg leading-relaxed">We're planning a free weekly trivia contest with a ShirtNerdXL shirt as the winner's prize and coupons for runners-up. The official prize, eligibility, deadlines and rules will be published before entries open.</p>
    <div className="mt-8"><HowToPlay /></div>
    <p className="mt-6 max-w-2xl text-sm leading-relaxed text-ink/75">No purchase is required to play practice. This preview does not accept entries, collect contact details or award prizes. ShirtNerdXL is an independent brand and is not affiliated with Star Trek or Star Wars.</p>
    <Link href="/challenge" className="arcade-button mt-6 bg-lime text-ink hover:bg-lime-dark">Try the practice round →</Link>
  </Container>;
}
