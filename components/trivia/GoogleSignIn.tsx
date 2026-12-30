"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";

export default function GoogleSignIn({ signedIn }: { signedIn: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleClick() {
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
    <button type="button" onClick={handleClick} disabled={pending}
      className="inline-flex min-h-12 items-center justify-center gap-3 rounded bg-cream px-6 py-3 font-bold text-ink hover:bg-white disabled:cursor-wait disabled:opacity-60">
      {pending ? "Please wait…" : signedIn ? "Sign out" : "Sign in with Google"}
    </button>
    {error && <p role="alert" className="text-sm text-cream">{error}</p>}
  </div>;
}
