import { createLegonautOrderStore } from "@/lib/legonaut-order-store.mjs";
import { verifyStripeEvent } from "@/lib/legonaut-fulfillment.mjs";
import { deliverPaidLegonaut } from "@/lib/legonaut-handoff.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;

export async function POST(request:Request) {
  const env=process.env;
  const mode=env.SNXL_FULFILLMENT_MODE;
  if (mode !== "test" && mode !== "live" && mode !== "verify") return new Response(null,{status:404});
  if ((mode==="verify" && env.VERCEL_ENV!=="production") ||
      (mode==="live" && (env.VERCEL_ENV!=="production" || env.SNXL_LEGONAUT_LIVE_CHECKOUT!=="1")) ||
      (mode==="test" && (env.VERCEL_ENV!=="preview" || !["legonaut-fulfillment-prep","legonaut-checkout-release"].includes(env.VERCEL_GIT_COMMIT_REF??"")))) {
    return new Response(null,{status:404});
  }
  const secret=env.STRIPE_WEBHOOK_SECRET;
  const signature=request.headers.get("stripe-signature");
  if(!signature||signature.length>4096) return new Response(null,{status:400});
  if(!secret || (mode!=="verify" && (!env.SNXL_ORDER_REDIS_REST_URL || !env.SNXL_ORDER_REDIS_REST_TOKEN || !env.SNXL_LEGONAUT_ARTWORK_URL))){
    return new Response(null,{status:503});
  }
  const reader=request.body?.getReader();
  if(!reader) return new Response(null,{status:400});
  let n=0;
  const chunks:Uint8Array[]=[];
  try{
    for(;;){
      const part=await reader.read();
      if(part.done)break;
      n+=part.value.byteLength;
      if(n>262144){await reader.cancel();return new Response(null,{status:413});}
      chunks.push(part.value);
    }
    const raw=Buffer.concat(chunks);
    if(mode==="verify"){
      const event=verifyStripeEvent(raw,signature,secret);
      if(event?.livemode===true) console.info("stripe-webhook: verified live notification",event.object);
      return new Response(null,{status:event?.livemode===true?204:400,headers:{"Cache-Control":"no-store"}});
    }
    if(!env.SNXL_ORDER_REDIS_REST_URL || !env.SNXL_ORDER_REDIS_REST_TOKEN) return new Response(null,{status:503});
    const store=createLegonautOrderStore({url:env.SNXL_ORDER_REDIS_REST_URL,
      token:env.SNXL_ORDER_REDIS_REST_TOKEN,mode});
    return deliverPaidLegonaut(raw,signature,{mode,environment:env.VERCEL_ENV,
      siteEnabled:env.SNXL_LEGONAUT_LIVE_CHECKOUT==="1",secret,store,
      artwork:async()=>env.SNXL_LEGONAUT_ARTWORK_URL,
      stripeKey:mode==="live"?env.STRIPE_SECRET_KEY:env.TEST_SECRET_KEY,
      gelatoKey:env.GELATO_API_KEY??env.GELATO_SANDBOX_API_KEY});
  }catch{return new Response(null,{status:503});}
}
