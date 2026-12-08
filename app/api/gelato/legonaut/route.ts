import { isPilotEnvironment, quoteLegonaut } from "@/lib/legonaut-gelato.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isPilotEnvironment(process.env)) return new Response(null, {status:404});
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return new Response(null, {status:403});
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) return new Response(null, {status:415});
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, {status:400});
  let body = "", byteLength = 0;
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      byteLength += chunk.value.byteLength;
      if (byteLength > 256) { await reader.cancel(); return new Response(null, {status:413}); }
      body += decoder.decode(chunk.value,{stream:true});
    }
    body += decoder.decode();
    const data = JSON.parse(body);
    if (!data || typeof data !== "object" || Object.keys(data).some(k=>k!=="size"&&k!=="destination") || typeof data.size !== "string") {
      return new Response(null, {status:400});
    }
    return quoteLegonaut(data.size, {env:process.env,destination:data.destination});
  } catch {
    return new Response(null, {status:400});
  }
}
