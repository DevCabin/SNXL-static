import Link from "next/link";
import { FOOTER_LINKS } from "@/data/config";
import Logo from "./Logo";
import AnalyticsPreferences from "./AnalyticsPreferences";

export default function Footer() {
  return (
    <footer className="bg-space text-cream">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:flex md:items-start md:gap-16">
        <Logo className="text-4xl md:text-5xl shrink-0" />
        <p className="mt-6 max-w-xl text-sm leading-7 text-white/80 md:mt-2">
          Nerd trivia, graphic tees, and a community that wears its obsessions.
          Browse sizes up to 5XL. Shirt requests are confirmed personally.
          Questions? Visit the{" "}
          <Link href="/contact" className="underline underline-offset-4 hover:text-lime">
            contact page
          </Link>{" "}
          — we&apos;d love to hear from you.
        </p>
      </div>
      <div className="border-t border-white/15">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            {FOOTER_LINKS.map(l => (
              <li key={l.href}>
                <Link href={l.href} className="font-mono text-xs uppercase tracking-wider text-white/70 hover:text-lime">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <AnalyticsPreferences />
          <p className="mt-4 text-center text-xs text-white/60">
            © 2026 Shirt Nerd XL. Independent; not affiliated with Star Trek or Star Wars. Requests only — no payment is collected on this site.
          </p>
        </div>
      </div>
    </footer>
  );
}
