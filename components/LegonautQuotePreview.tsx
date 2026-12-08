"use client";
import { useState } from "react";
import { sizes, getLegonautVariant } from "@/lib/legonaut-catalog.mjs";

type Result = {
  size: string; retailCents: number; subtotalCents: number; destination: string;
  shipping: {name:string;cents:number;minDays:number|null;maxDays:number|null};
};
const usd = (n:number) => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n/100);

export default function LegonautQuotePreview() {
  const [size,setSize] = useState("5XL");
  const [result,setResult] = useState<Result|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const variant = getLegonautVariant(size);
  async function getQuote() {
    setBusy(true); setResult(null); setError("");
    try {
      const response = await fetch("/api/gelato/legonaut",{method:"POST",
        headers:{"Content-Type":"application/json"},body:JSON.stringify({size})});
      const data = await response.json().catch(()=>null);
      if (!response.ok || data?.mode !== "sandbox") {
        setError(data?.error ?? "The quote couldn't be loaded. Please try again.");
      } else setResult(data);
    } catch {
      setError("The quote couldn't be loaded. Please try again.");
    } finally { setBusy(false); }
  }
  return <div className="mt-8 border border-ink/15 bg-white p-5 sm:p-7">
    <p className="text-sm">Black tee · One shirt · Shipping test to Austin, TX</p>
    <p className="mt-2 text-sm text-ink/70">Preview only. Gelato uses sample art for this shipping test. No payment, order, or personal information is collected.</p>
    <div className="mt-6 flex flex-wrap items-end gap-4">
      <label className="grid gap-1 text-sm font-bold">
        Size
        <select className="rounded border border-ink/40 bg-white p-2" disabled={busy} value={size}
          onChange={e=>{setSize(e.target.value);setResult(null);setError("");}}>
          {sizes.map(s=><option key={s}>{s}</option>)}
        </select>
      </label>
      <span className="pb-2 text-lg font-bold">{variant && usd(variant.retailCents)}</span>
      <button className="rounded bg-ink px-4 py-2 font-bold text-white disabled:opacity-50" type="button"
        disabled={busy} onClick={getQuote}>{busy ? "Checking shipping…" : "Get sandbox shipping quote"}</button>
    </div>
    <div className="mt-3" role="status" aria-live="polite">
      {error && <p>{error}</p>}
      {result && <div className="space-y-1">
        <p>{result.shipping.name} to {result.destination}: <strong>{usd(result.shipping.cents)}</strong></p>
        <p>{result.size} shirt and shipping: <strong>{usd(result.subtotalCents)}</strong> before tax</p>
        {result.shipping.minDays !== null && result.shipping.maxDays !== null &&
          <p className="text-sm">Gelato estimate: {result.shipping.minDays}–{result.shipping.maxDays} days.</p>}
      </div>}
    </div>
  </div>;
}
