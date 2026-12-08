import { notFound } from "next/navigation";
import Container from "@/components/ui/Container";
import LegonautQuotePreview from "@/components/LegonautQuotePreview";
import { isPilotEnvironment } from "@/lib/legonaut-gelato.mjs";
import { handle } from "@/lib/legonaut-catalog.mjs";

export const dynamic = "force-dynamic";
export const metadata = { title: "Legonaut Sandbox", robots: {index:false,follow:false} };

export default function CheckoutPreview() {
  if (!isPilotEnvironment(process.env)) notFound();
  return <Container className="max-w-3xl py-10 sm:py-14">
    <a className="text-sm underline" href={"/products/"+handle}>Back to Legonaut</a>
    <p className="mt-6 text-sm font-bold uppercase tracking-wider">Gelato sandbox</p>
    <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Legonaut: Totally Qualified for Space</h1>
    <LegonautQuotePreview />
  </Container>;
}
