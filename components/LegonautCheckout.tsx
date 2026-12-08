"use client";
import { useState } from "react";

const fields = [
  ["firstName","First name","given-name",25,true], ["lastName","Last name","family-name",25,true],
  ["addressLine1","Street address","address-line1",35,true], ["addressLine2","Apartment or unit","address-line2",35,false],
  ["city","City","address-level2",30,true], ["state","State abbreviation","address-level1",2,true],
  ["postCode","ZIP code","postal-code",10,true], ["email","Email","email",150,true],
] as const;

export default function LegonautCheckout({mode}:{mode:"live"|"test"}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  async function checkout(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(busy)return;
    const f=new FormData(event.currentTarget);
    const address=Object.fromEntries(fields.map(([name])=>[name,f.get(name)]));
    setBusy(true);setError("");
    try {
      const r=await fetch("/api/legonaut/checkout",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({size:f.get("size"),attempt:crypto.randomUUID(),address:{...address,country:"US"}})});
      const data=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(data.error||"Checkout is unavailable right now.");
      const payment=new URL(data.url);
      if(payment.origin!=="https://checkout.stripe.com")throw new Error("Could not open Stripe Checkout.");
      window.location.assign(payment.href);
    }catch(err){setError(err instanceof Error?err.message:"Checkout is unavailable right now.");setBusy(false);}
  }
  return <form onSubmit={checkout} className="mt-8 space-y-4 border border-ink/15 bg-white p-5">
    <h2 className="text-xl font-bold">{mode==="test"?"Test checkout · no real payment":"Buy Legonaut"}</h2>
    <p className="text-sm text-ink/80">One black tee, U.S. delivery where available. Stripe shows shipping, tax and the total before you pay. To change the shipping address, return here first.</p>
    <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
      <label className="sm:col-span-2">Size
        <select name="size" className="mt-1 block w-full border border-ink/30 p-2">
          {["L","XL","2XL","3XL","4XL","5XL"].map(size=><option key={size} value={size}>{size} · {["4XL","5XL"].includes(size)?"$28.99":"$26.99"}</option>)}
        </select>
      </label>
      {fields.map(([name,label,autoComplete,maxLength,required])=><label key={name}>{label}
        <input type={name==="email"?"email":"text"} name={name} autoComplete={autoComplete} maxLength={maxLength}
          required={required} className="mt-1 block w-full border border-ink/30 p-2"/>
      </label>)}
      <button type="submit" className="mt-2 border border-ink bg-ink px-4 py-3 font-bold text-white sm:col-span-2">
        {busy?"Checking shipping…":"Continue to Stripe"}
      </button>
    </fieldset>
    <p className="text-xs text-ink/70">Stripe processes payment. Gelato receives the shipping details for fulfillment. <a href="/privacy-policy" className="underline">Privacy policy</a></p>
    {error&&<p role="alert" className="font-medium">{error}</p>}
  </form>;
}
