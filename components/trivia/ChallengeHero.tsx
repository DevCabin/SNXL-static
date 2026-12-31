import Link from "next/link";
import Container from "@/components/ui/Container";

import { centralDisplay } from "@/lib/trivia/admin-types";
import type { PublicRound } from "@/lib/trivia/public-round";

export default function ChallengeHero({ round }: { round: PublicRound | null }) {
  const enter = round?.status === "open";
  const resume = round?.status === "ending";
  const roundLink = round ? `/challenge/shootout?round=${encodeURIComponent(round.id)}` : "/challenge";
  const statusLabel = enter ? "Official round open" : resume ? "Round ending" : round ? "Next round scheduled" : "Practice available";
  return (
    <section className="challenge-sky relative overflow-hidden bg-space text-cream">
      <Container className="relative grid items-center gap-10 py-12 md:py-20 lg:grid-cols-[1.15fr_.85fr] lg:gap-14">
        <div>
          <div className="eyebrow flex flex-wrap items-center gap-3 text-lime">
            <span className="inline-block h-2 w-2 bg-lime" aria-hidden="true" />
            The weekly nerd challenge
            <span className="border border-silver/50 px-2 py-1 text-[10px] text-silver">{statusLabel}</span>
          </div>
          <h1 className="mt-5 font-display text-[clamp(2.65rem,7.1vw,6.25rem)] uppercase leading-[.96] tracking-tight">
            Two universes.<br /><span className="text-lime">One challenge.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-cream/85">
            Think you know your Star Trek and Star Wars? Five questions. Show off your nerd credentials.
          </p>
          <p className="mt-3 max-w-xl leading-relaxed text-silver">
            {round ? <><strong className="text-cream">{round.title}</strong><br />
              {round.status === "upcoming" ? "Opens " + centralDisplay(round.opens) : "Closes " + centralDisplay(round.closes)}.
              {resume ? " New attempts are closed; finish an existing attempt before the deadline." : " Win a free featured shirt or a runner-up coupon. No purchase necessary."}</>
              : "Play the free practice round while you wait for the next official contest."}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link href={enter || resume ? roundLink : "/challenge"} className="arcade-button bg-lime text-ink hover:bg-lime-dark">{enter ? "Enter challenge" : resume ? "Resume challenge" : "Play practice"} <span aria-hidden="true">→</span></Link>
            <Link href="/designs" className="arcade-button border border-silver text-cream hover:border-lime hover:text-lime">Browse nerd shirts</Link>
          </div>
          <p className="mt-5 font-mono text-xs uppercase tracking-wide text-silver">{round ? "Free to enter · 5 questions · 12 seconds each · Google sign-in" : "Free practice · 5 questions · no sign-up"}</p>
        </div>
        <div className="relative">
          <div className="mission-card overflow-hidden border border-panel bg-charcoal/90 p-5 sm:p-8">
            <div className="flex justify-between gap-2 border-b border-panel pb-4 font-mono text-xs uppercase tracking-wider text-silver">
              <span>Weekly transmission</span><span className="text-cyan">{round ? statusLabel : "Practice signal"}</span>
            </div>
            <svg viewBox="0 0 440 310" role="img" aria-label="Original retro space illustration: two planets, elliptical orbits, a distant star, and a rocket-shaped marker" className="mx-auto my-4 w-full max-w-[440px]">
              <defs>
                <pattern id="planet-lines" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L8 0" stroke="#14171d" strokeWidth="2" opacity=".25"/></pattern>
              </defs>
              <g fill="#fff8e9" opacity=".8"><circle cx="31" cy="58" r="2"/><circle cx="389" cy="37" r="2"/><circle cx="401" cy="225" r="1.8"/><circle cx="74" cy="264" r="2"/><circle cx="219" cy="25" r="2"/><circle cx="325" cy="287" r="2"/><path d="M366 89v16m-8-8h16M84 110v12m-6-6h12" stroke="#fff8e9" strokeWidth="2"/></g>
              <g fill="none" stroke="#55606d" strokeWidth="1.5"><ellipse cx="221" cy="153" rx="198" ry="85" transform="rotate(-24 221 153)"/><ellipse cx="221" cy="153" rx="198" ry="85" transform="rotate(24 221 153)" strokeDasharray="5 8"/><circle cx="221" cy="153" r="121" strokeDasharray="2 7"/></g>
              <circle cx="145" cy="169" r="77" fill="#a6d40e"/><circle cx="145" cy="169" r="77" fill="url(#planet-lines)"/><path d="M69 166c43 31 99 30 153-5M85 213c41 19 91 14 124-7" stroke="#14171d" strokeWidth="3" fill="none" opacity=".65"/>
              <circle cx="302" cy="113" r="54" fill="#72ddf7"/><circle cx="302" cy="113" r="54" fill="url(#planet-lines)"/><ellipse cx="302" cy="113" rx="81" ry="20" transform="rotate(-28 302 113)" fill="none" stroke="#fff8e9" strokeWidth="4"/>
              <path d="M251 210l26-20-7 32-8-7-12-5z" fill="#e8112d" stroke="#fff8e9" strokeWidth="1.5"/>
              <path d="M244 219l-20 15m12-4-15 12" stroke="#fff8e9" strokeWidth="2" strokeLinecap="round"/>
              <g fontFamily="monospace" fontSize="11" fill="#b5bdc9"><text x="26" y="295">SECTOR / 01</text><text x="319" y="295">SECTOR / 02</text></g>
            </svg>
            <div className="grid grid-cols-2 border-t border-panel pt-4">
              <div><p className="eyebrow text-silver">Your mission</p><p className="mt-1 font-display text-2xl text-lime">05 Qs</p></div>
              <div className="border-l border-panel pl-4"><p className="eyebrow text-silver">Difficulty</p><p className="mt-1 font-display text-xl text-cream">All levels</p></div>
            </div>
          </div>
          <span className="absolute -right-2 -top-2 h-5 w-5 border-r-4 border-t-4 border-lime" aria-hidden="true"/>
          <span className="absolute -bottom-2 -left-2 h-5 w-5 border-b-4 border-l-4 border-lime" aria-hidden="true"/>
        </div>
      </Container>
    </section>
  );
}
