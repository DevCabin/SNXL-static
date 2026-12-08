import {checkoutMode,startLegonautSale} from "@/lib/legonaut-checkout.mjs";
import {createLegonautOrderStore} from "@/lib/legonaut-order-store.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=55;

export async function POST(request:Request) {
  const env=process.env, mode=checkoutMode(env);
  if(!mode)return new Response(null,{status:404});
  const origin=mode==="live"?"https://www.shirtnerdxl.com":"https://"+env.VERCEL_URL;
  if(request.headers.get("origin")!==origin || !request.headers.get("content-type")?.startsWith("application/json")){
    return new Response(null,{status:403});
  }
  try {
    const reader=request.body?.getReader();
    if(!reader)return new Response(null,{status:400});
    const body:Uint8Array[]=[]; let bytes=0;
    while(true){
      const next=await reader.read();
      if(next.done)break;
      bytes+=next.value.byteLength;
      if(bytes>4096){await reader.cancel();return new Response(null,{status:413});}
      body.push(next.value);
    }
    let input;
    try{input=JSON.parse(Buffer.concat(body).toString("utf8"));}catch{return new Response(null,{status:400});}
    if(!env.SNXL_ORDER_REDIS_REST_URL||!env.SNXL_ORDER_REDIS_REST_TOKEN)return new Response(null,{status:503});
    const store=createLegonautOrderStore({mode,url:env.SNXL_ORDER_REDIS_REST_URL,token:env.SNXL_ORDER_REDIS_REST_TOKEN});
    return startLegonautSale(input,{env,store});
  }catch{return new Response(null,{status:503});}
}
