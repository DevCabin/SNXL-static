import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import GoogleSignIn from "@/components/trivia/GoogleSignIn";
import { getAdmin } from "@/lib/trivia/admin-server";
import { authIsConfigured, getAuth } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "Test Google sign-in",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function SignInPage() {
  const enabled = authIsConfigured();
  const result = enabled ? await getAuth().getSession() : null;
  const user = result?.data?.user;
  const admin=enabled&&user?await getAdmin():null;
  return <section className="challenge-sky bg-space text-cream">
    <Container className="max-w-2xl py-12 md:py-20">
      <p className="eyebrow text-lime">Private preview · Authentication test</p>
      <h1 className="mt-3 font-display text-3xl uppercase sm:text-5xl">Enter the shootout</h1>
      <div className="mt-7 space-y-5 rounded-lg border border-panel bg-charcoal p-6 md:p-9">
        <p>We’re testing Google sign-in for the upcoming five-question timed challenge. No contest entries or prizes are awarded in this preview.</p>
        {!enabled ? <p>Preview authentication isn't configured in this environment.</p> :
          <>
            {user ? <div role="status"><p className="font-bold text-lime">Google sign-in successful</p>
              <p className="mt-2 break-words text-sm text-silver">Signed in as {user.email}.</p>
              <p className="mt-2 text-sm text-silver">Your Google account will identify your single weekly attempt when the competition opens.</p>
              <Link href="/challenge/shootout" className="mt-4 inline-block rounded bg-lime px-5 py-3 font-bold text-ink">Open the timed shootout test →</Link>
              {admin&&<Link href="/challenge/admin" className="ml-3 mt-3 inline-block font-bold text-lime underline">Contest admin →</Link>}
              </div> : <p className="text-sm text-silver">Choose your Google account. No separate password or marketing subscription is required.</p>}
            <GoogleSignIn signedIn={Boolean(user)} />
          </>}
        <div className="flex flex-wrap gap-4 text-sm">
          <Link href="/challenge" className="underline hover:text-lime">Back to practice</Link>
          <Link href="/privacy-policy" className="underline hover:text-lime">Privacy policy</Link>
        </div>
      </div>
    </Container>
  </section>;
}
