"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const MEASUREMENT_ID = "G-KST7C1T312";
const PREFERENCE_KEY = "snxl-analytics-consent";
const SCRIPT_ID = "snxl-ga4";
type Choice = "accepted" | "declined";
type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  "ga-disable-G-KST7C1T312"?: boolean;
};
const liveHost = () =>
  ["shirtnerdxl.com", "www.shirtnerdxl.com"].includes(window.location.hostname);

function enableAnalytics() {
  // Never count preview or local development visits in the production property.
  if (!liveHost()) return;
  const w = window as AnalyticsWindow;
  w[`ga-disable-${MEASUREMENT_ID}`] = false;
  if (document.getElementById(SCRIPT_ID)) {
    w.gtag?.("consent", "update", { analytics_storage: "granted" });
    return;
  }
  w.dataLayer = w.dataLayer || [];
  w.gtag = w.gtag || function () { w.dataLayer!.push(arguments); };
  w.gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  w.gtag("set", {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  w.gtag("js", new Date());
  const script = document.createElement("script");
  script.id = SCRIPT_ID;
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${MEASUREMENT_ID}`;
  document.head.appendChild(script);
}

function disableAnalytics() {
  if (!liveHost()) return;
  const w = window as AnalyticsWindow;
  w[`ga-disable-${MEASUREMENT_ID}`] = true;
  w.gtag?.("consent", "update", { analytics_storage: "denied" });
  // Clear only cookies created by this site's GA4 installation.
  for (const name of document.cookie.split(";").map((cookie) => cookie.trim().split("=")[0])) {
    if (name === "_ga" || name === "_ga_KST7C1T312") {
      document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
      document.cookie = `${name}=; Max-Age=0; Path=/; Domain=shirtnerdxl.com; SameSite=Lax`;
    }
  }
}

export default function AnalyticsPreferences() {
  const [ready, setReady] = useState(false);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let saved: Choice | null = null;
    try {
      const value = localStorage.getItem(PREFERENCE_KEY);
      if (value === "accepted" || value === "declined") saved = value;
    } catch { /* Storage can be unavailable; keep analytics off until consent. */ }
    setChoice(saved);
    setOpen(saved === null);
    setReady(true);
    if (saved === "accepted") enableAnalytics();
    else disableAnalytics();
  }, []);

  function choose(value: Choice) {
    try { localStorage.setItem(PREFERENCE_KEY, value); } catch { /* session-only choice */ }
    if (value === "accepted") enableAnalytics();
    else disableAnalytics();
    setChoice(value);
    setOpen(false);
  }

  return (
    <div className="mt-4 text-center text-xs">
      <button type="button" onClick={() => setOpen((value) => !value)}
        aria-expanded={open} aria-controls="snxl-analytics-preferences"
        className="text-white/80 underline underline-offset-4 hover:text-lime focus-visible:outline focus-visible:outline-lime">
        Analytics preferences
      </button>
      {ready && open && (
        <section id="snxl-analytics-preferences" aria-label="Analytics preferences"
          className="fixed bottom-3 left-3 right-3 z-50 mx-auto max-w-lg rounded-xl border border-white/25 bg-charcoal p-4 text-left text-sm text-white shadow-xl sm:left-auto sm:right-4">
          <p className="font-bold">Help us improve ShirtNerdXL</p>
          <p className="mt-2 text-xs leading-relaxed text-white/80">
            May we use optional analytics cookies to understand how the site is used?
            This is not required to browse the site or request a shirt. Read our{" "}
            <Link href="/privacy-policy" className="underline">privacy policy</Link>.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => choose("declined")}
              className="rounded border border-white/40 px-3 py-2 text-xs font-bold hover:bg-white/10 focus-visible:outline focus-visible:outline-lime">
              Decline analytics
            </button>
            <button type="button" onClick={() => choose("accepted")}
              className="rounded border border-white/40 px-3 py-2 text-xs font-bold hover:bg-white/10 focus-visible:outline focus-visible:outline-lime">
              Accept analytics
            </button>
          </div>
        </section>
      )}
      {ready && choice !== null && <span className="sr-only">Analytics {choice}.</span>}
    </div>
  );
}
