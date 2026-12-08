import { isPilotEnvironment } from "@/lib/legonaut-gelato.mjs";
import { startLegonautCheckout } from "@/lib/legonaut-stripe.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (!isPilotEnvironment(process.env)) return new Response(null,{status:404});
  const origin=request.headers.get("origin");
  const hosts=[process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL].filter(Boolean);
  if (!origin || !hosts.some(host=>origin==="https://"+host)) return new Response(null,{status:403});
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return new Response(null,{status:415});
  const reader=request.body?.getReader();
  if (!reader) return new Response(null,{status:400});
  const decoder=new TextDecoder();
  let raw="", n=0;
  try {
    for (;;) {
      const chunk=await reader.read();
      if (chunk.done) break;
      n+=chunk.value.byteLength;
      if(n>256){await reader.cancel();return new Response(null,{status:413});}
      raw+=decoder.decode(chunk.value,{stream:true});
    }
    const data=JSON.parse(raw+decoder.decode());
    if(!data||typeof data!=="object"||Object.keys(data).some(k=>!["size","attempt","destination"].includes(k))||
       typeof data.size!=="string"||typeof data.attempt!=="string") return new Response(null,{status:400});
    return startLegonautCheckout({size:data.size,attempt:data.attempt,destination:data.destination},{env:process.env});
  }catch{return new Response(null,{status:400});}
}
