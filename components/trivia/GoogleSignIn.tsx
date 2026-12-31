"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PILOT_ELIGIBILITY } from "@/lib/trivia/rules";
import { authClient } from "@/lib/auth/client";

export default function GoogleSignIn({ signedIn,requireEligibility=false }: { signedIn: boolean; requireEligibility?: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [eligible,setEligible]=useState(false);

  const attemptedExchange = useRef(false);
  useEffect(() => {
    if (signedIn || attemptedExchange.current ||
        !new URLSearchParams(window.location.search).has("neon_auth_session_verifier")) return;
    attemptedExchange.current = true;
    setPending(true);
    // The browser SDK forwards the returned OAuth verifier into getSession.
    // The same-origin auth handler establishes the HttpOnly session cookie.
    authClient.getSession().then(({ data, error: authError }) => {
      if (!authError && data?.session && data.user) {
        window.location.replace("/challenge/sign-in");
        return;
      }
      setError("Google returned successfully, but your session could not be restored. Please try again.");
      setPending(false);
    }).catch(() => {
      setError("Google returned successfully, but your session could not be restored. Please try again.");
      setPending(false);
    });
  }, [signedIn]);

  async function handleClick() {
    if(requireEligibility&&!signedIn&&!eligible)return;
    setPending(true);
    setError("");
    try {
      if (signedIn) {
        await authClient.signOut();
        window.location.assign("/challenge/sign-in");
        return;
      }
      const callbackURL = new URL("/challenge/sign-in", window.location.origin).href;
      await authClient.signIn.social({
        provider: "google",
        callbackURL,
        errorCallbackURL: callbackURL,
      });
    } catch {
      setError(signedIn ? "Couldn't sign out. Please try again." : "Google sign-in could not start. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return <div className="space-y-3">
    {requireEligibility&&!signedIn&&<label className="flex gap-3 text-sm"><input type="checkbox" checked={eligible} onChange={e=>setEligible(e.target.checked)}/><span>{PILOT_ELIGIBILITY} <Link href="/how-to-win" target="_blank" rel="noopener" className="underline text-lime">Read rules first.</Link></span></label>}
    <button type="button" onClick={handleClick} disabled={pending||(requireEligibility&&!signedIn&&!eligible)}
      className="inline-flex min-h-12 items-center justify-center gap-3 rounded bg-cream px-6 py-3 font-bold text-ink hover:bg-white disabled:cursor-wait disabled:opacity-60">
      {pending ? "Please wait…" : signedIn ? "Sign out" : "Sign in with Google"}
    </button>
    {error && <p role="alert" className="text-sm text-cream">{error}</p>}
  </div>;
}
