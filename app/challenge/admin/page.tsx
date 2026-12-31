import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/ui/Container";
import ContestAdmin from "@/components/trivia/ContestAdmin";
import { getAdmin, triviaConfigured } from "@/lib/trivia/admin-server";
import { triviaMode, contestEntryEnabled } from "@/lib/trivia/mode";
import { getPrizeProducts } from "@/lib/catalog";

export const metadata:Metadata={title:"Contest Admin",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function Page(){
  if(!triviaConfigured())notFound();
  const admin=await getAdmin();
  const isPreview=triviaMode()==="preview";
  const canSchedule=contestEntryEnabled();
  return <section className="bg-space text-cream"><Container className="max-w-5xl py-8 md:py-14">
    <p className="eyebrow text-lime">ShirtNerdXL · {isPreview?"Owner-only private preview":"Owner-only production dashboard"}</p>
    <h1 className="mt-2 font-display text-3xl uppercase sm:text-5xl">Contest Control</h1>
    <p className="mb-6 mt-3 text-silver">{isPreview?"Prepare weekly shootouts, schedule test rounds and review rankings. Nothing here awards a prize or publishes to the live storefront.":"Create and review real contest drafts. No prizes are awarded automatically."}</p>
    {admin?<ContestAdmin isPreview={isPreview} canSchedule={canSchedule} products={getPrizeProducts().map(p=>({handle:p.handle,title:p.title}))}/>:<div className="rounded border border-panel bg-charcoal p-5"><p>Owner access required.</p><Link href="/challenge/sign-in" className="mt-3 inline-block font-bold text-lime underline">Sign in with the owner’s Google account</Link></div>}
  </Container></section>;
}
