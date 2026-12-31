import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms for using the ShirtNerdXL website, shirt requests and weekly trivia service.",
  alternates: { canonical: "/terms-of-service" },
};

export default function TermsPage() {
  return (
    <Container className="max-w-3xl py-14 md:py-20">
      <h1 className="font-display text-3xl uppercase tracking-tight sm:text-4xl">Terms of service</h1>
      <p className="mt-3 text-sm text-ink/70">Updated December 30, 2026</p>
      <div className="mt-6 space-y-6 text-sm leading-7 text-ink/90">
        <section>
          <h2 className="font-display text-xl uppercase">Using ShirtNerdXL</h2>
          <p className="mt-2">ShirtNerdXL provides a graphic-shirt catalog, request forms and a weekly trivia service. You may browse without an account. Please use the service lawfully, respect other users, and do not interfere with its operation or attempt to access other people's accounts or data.</p>
        </section>
        <section>
          <h2 className="font-display text-xl uppercase">Shirt requests</h2>
          <p className="mt-2">Submitting a shirt request is not a purchase or a commitment to pay. We confirm product availability, size, shipping and payment details separately before an order is placed. Read our <Link href="/how-ordering-works" className="font-bold underline">ordering information</Link> and <Link href="/shipping-returns" className="font-bold underline">shipping and returns information</Link>.</p>
        </section>
        <section>
          <h2 className="font-display text-xl uppercase">Google sign-in and trivia</h2>
          <p className="mt-2">When available, Google sign-in is used to authenticate trivia participants. Use your own account, provide accurate information and do not bypass entry limits, use outside assistance during timed questions, submit fraudulent entries or manipulate results. You are responsible for protecting your own Google account. Our Weekly Nerd Challenge is described on the <Link href="/trivia" className="font-bold underline">trivia homepage</Link>.</p>
          <p className="mt-2">Practice activities do not award prizes. Official contests are free and will have separate published rules describing eligibility, timing, scoring, prizes and how winners are selected. No purchase will be necessary. The official rules for a specific round govern that contest. Check the trivia homepage for the current entry period and availability.</p>
        </section>
        <section>
          <h2 className="font-display text-xl uppercase">Privacy and contact</h2>
          <p className="mt-2">Our <Link href="/privacy-policy" className="font-bold underline">Privacy Policy</Link> explains information collected, Google sign-in, optional analytics and how to request access or deletion. The trivia service is operated by ShirtNerdXL and is not sponsored or administered by Google. For help or questions, email <a href="mailto:shirtnerdxl@gmail.com" className="font-bold underline">shirtnerdxl@gmail.com</a> or use our <Link href="/contact" className="font-bold underline">contact form</Link>.</p>
        </section>
      </div>
    </Container>
  );
}
