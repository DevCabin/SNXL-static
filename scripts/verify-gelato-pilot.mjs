// Opt-in diagnostics on one exact Preview commit; no calls during normal builds.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { handlePilotQuote } from '../lib/gelato-quote.mjs';

const env = process.env;
if (env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'gelato-quote-pilot' &&
    env.GELATO_PILOT_SMOKE_SHA && env.GELATO_PILOT_SMOKE_SHA === env.VERCEL_GIT_COMMIT_SHA) {
  try {
    const catalog = JSON.parse(await readFile(new URL('../data/catalog.json', import.meta.url), 'utf8'));
    const configured = JSON.parse(env.GELATO_PILOT_VARIANT ?? 'null');
    let artworkVerified = false;
    if (configured?.artworkSha256 !== undefined) {
      const { artworkUrl, artworkSha256 } = configured;
      const artwork = new URL(artworkUrl);
      if (!/^[0-9a-f]{64}$/.test(artworkSha256) || artwork.protocol !== 'https:' ||
          !artwork.hostname.endsWith('.private.blob.vercel-storage.com') ||
          artwork.username || artwork.password) throw new Error('Invalid private artwork configuration');
      const file = await fetch(artwork, { signal: AbortSignal.timeout(12000), redirect: 'error', cache: 'no-store' });
      if (!file.ok || file.headers.get('content-type')?.split(';')[0] !== 'image/png') throw new Error('Private PNG unavailable');
      const hash = createHash('sha256');
      let total = 0;
      for await (const chunk of file.body) {
        total += chunk.byteLength;
        if (total > 8 * 1024 * 1024) throw new Error('Artwork too large');
        hash.update(chunk);
      }
      if (hash.digest('hex') !== artworkSha256) throw new Error('Artwork bytes did not match');
      artworkVerified = true;
    }
    const request = new Request('https://preview.invalid/api/gelato/quote', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + (env.SNXL_QUOTE_TOKEN?.trim() ?? '') },
    });
    const destination = configured?.destination ?? 'austin';
    const requireEuStock = configured?.requireEuStock === true;
    let euStock = null;
    if (requireEuStock) {
      if (destination !== 'stockholm' ||
          configured.productUid !== 'apparel_product_gca_t-shirt_gsc_crewneck_gcu_unisex_gqa_ultracotton_gsi_5xl_gco_black_gpr_4-0_gildan_2000' ||
          env.GELATO_PILOT_ENABLED !== '1' || !env.GELATO_SANDBOX_API_KEY?.trim()) throw new Error('Unsupported stock check');
      const stockResponse = await fetch('https://product.gelatoapis.com/v3/stock/region-availability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-KEY': env.GELATO_SANDBOX_API_KEY.trim() },
        body: JSON.stringify({ products: [configured.productUid] }),
        redirect: 'error', signal: AbortSignal.timeout(8000),
      });
      const stock = await stockResponse.json().catch(() => null);
      const item = stock?.productsAvailability?.find(x => x.productUid === configured.productUid);
      const status = item && Object.values(item).find(Array.isArray)?.find(x => x.stockRegionUid === 'EU')?.status;
      euStock = typeof status === 'string' && /^[a-z-]{1,32}$/.test(status) ? status : 'unverified';
      console.info('GELATO_EU_BLANK_STOCK ' + JSON.stringify({ http: stockResponse.status, exactVariant: Boolean(item), euStock }));
    }
    if (requireEuStock && euStock !== 'in-stock') {
      console.info('GELATO_PILOT_CHECK ' + JSON.stringify({ skipped: true, euStock }));
    } else if (destination === 'stockholm' && configured?.stockCheck === true &&
        configured.productUid === 'apparel_product_gca_t-shirt_gsc_crewneck_gcu_unisex_gqa_prm_gsi_5xl_gco_black_gpr_4-0_bella-and-canvas_3001') {
      const control = configured.productUid.replace('gsi_5xl','gsi_4xl');
      const alternate = 'apparel_product_gca_t-shirt_gsc_crewneck_gcu_unisex_gqa_heavy-weight_gsi_5xl_gco_black_gpr_4-0_gildan_5000';
      const probes = [
        ['bella5-stockholm', configured.productUid, '5XL', 'stockholm'],
        ['bella4-stockholm', control, '4XL', 'stockholm'],
        ['gildan5-stockholm', alternate, '5XL', 'stockholm'],
        ['bella5-austin', configured.productUid, '5XL', 'austin'],
      ];
      const probe = async ([label, uid, size, city]) => {
        let shape;
        const fetcher = async (url, options) => {
          const res = await fetch(url, options);
          const raw = await res.clone().json().catch(() => null);
          shape = { upstream: res.status, count: Array.isArray(raw?.quotes) ? raw.quotes.length : null,
            options: (Array.isArray(raw?.quotes) ? raw.quotes : []).slice(0,5).map(q => ({
              from: /^[A-Z]{2}$/.test(q.fulfillmentCountry ?? '') ? q.fulfillmentCountry : undefined,
              products: (Array.isArray(q.products) ? q.products : []).slice(0,5).map(x => ({
                exact: x.productUid === uid, item: x.itemReferenceId === 'pilot-tee',
                unit: x.quantity === 1, price: Number.isFinite(x.price) ? x.price : null,
                currency: /^[A-Z]{3}$/.test(x.currency ?? '') ? x.currency : null,
              })),
              methods: Array.isArray(q.shipmentMethods) ? q.shipmentMethods.slice(0,6).map(m => ({
                price: Number.isFinite(m.price) ? m.price : null,
                currency: /^[A-Z]{3}$/.test(m.currency ?? '') ? m.currency : null,
                type: ['normal','standard','express','pick_up','pallet'].includes(m.type) ? m.type : null,
              })) : null,
            })) };
          return res;
        };
        const res = await handlePilotQuote(request, { env: {...env, NODE_ENV: 'production',
          GELATO_PILOT_VARIANT: JSON.stringify({...configured, productUid: uid, size})}, catalog, destination: city, swedenQuoteAddress: city === 'stockholm' ? configured.swedenQuoteAddress : undefined, fetcher });
        return { label, ...shape, http:res.status, result:await res.json() };
      };
      const stock = async () => {
        try {
          const res = await fetch('https://product.gelatoapis.com/v3/stock/region-availability', {
            method:'POST', headers:{'Content-Type':'application/json','X-API-KEY':env.GELATO_SANDBOX_API_KEY?.trim()},
            body:JSON.stringify({products:[configured.productUid, control, alternate]}),
            signal:AbortSignal.timeout(8000), redirect:'error',
          });
          const raw = await res.json().catch(() => null);
          const counts = (raw?.productsAvailability ?? []).map(x => ({
            item: x.productUid === configured.productUid ? 'bella5' : x.productUid === control ? 'bella4' : x.productUid === alternate ? 'gildan5' : 'unknown',
            regions: Object.values(x).find(Array.isArray)?.filter(z => ['EU','US-CA'].includes(z.stockRegionUid))
              .map(z=>({region:z.stockRegionUid,status: /^[a-z-]{1,32}$/.test(z.status) ? z.status : 'unknown'})) ?? [],
          }));
          return { upstream:res.status, counts };
        } catch { return { error:'Stock check did not respond' }; }
      };
      const [inventory, quotes] = await Promise.all([stock(), Promise.all(probes.map(probe))]);
      console.info('GELATO_STOCKHOLM_STOCK ' + JSON.stringify(inventory));
      for (const quote of quotes) console.info('GELATO_STOCKHOLM_PROBE ' + JSON.stringify(quote));
    } else {
    const response = await handlePilotQuote(request, { env: { ...env, NODE_ENV: 'production' }, catalog, destination, swedenQuoteAddress: configured?.swedenQuoteAddress });
    const result = await response.json();
    // The handler returns only quote amounts and generic errors, never raw provider data.
    console.info('GELATO_PILOT_CHECK ' + JSON.stringify({ http: response.status, destination, artworkVerified, ...result }));
    }
  } catch {
    console.info('GELATO_PILOT_CHECK {"error":"Unable to run the preview quote check."}');
  }
}

if (env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'gelato-quote-pilot' &&
    env.LEGONAUT_SMOKE_SHA && env.LEGONAUT_SMOKE_SHA === env.VERCEL_GIT_COMMIT_SHA) {
  let phase = 'catalog';
  try {
    const catalog = JSON.parse(await readFile(new URL('../data/catalog.json', import.meta.url), 'utf8'));
    phase = 'artwork URL';
    const artworkUrl = env.LEGONAUT_ARTWORK_URL;
    const url = new URL(artworkUrl);
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.private.blob.vercel-storage.com') ||
        url.username || url.password) throw new Error();
    phase = 'artwork download';
    const file = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(12000),cache:'no-store'});
    if (!file.ok) { console.info('LEGONAUT_ART_HTTP ' + file.status); throw new Error(); }
    phase = 'artwork byte check';
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length > 8 * 1024 * 1024 || bytes.subarray(0,8).toString('hex') !== '89504e470d0a1a0a' || createHash('sha256').update(bytes).digest('hex') !== 'e404c7d485a65fa969bc34b6f4a07971ade9564f94f8da2e8de350242f050129') throw new Error();
    phase = 'Gelato quote';
    const variant = {handle:'legonaut-totally-qualified-for-space',size:'5XL',color:'Black',
      productUid:'apparel_product_gca_t-shirt_gsc_crewneck_gcu_unisex_gqa_prm_gsi_5xl_gco_black_gpr_4-0_bella-and-canvas_3001',artworkUrl};
    const request = new Request('https://preview.invalid/api/gelato/quote', {
      method:'POST', headers:{Authorization:'Bearer ' + (env.SNXL_QUOTE_TOKEN?.trim() ?? '')},
    });
    const response = await handlePilotQuote(request,{env:{...env,NODE_ENV:'production',GELATO_PILOT_ENABLED:'1',GELATO_PILOT_VARIANT:JSON.stringify(variant)},catalog,destination:'austin'});
    console.info('LEGONAUT_QUOTE_RESULT ' + JSON.stringify({http:response.status,artworkVerified:true,...await response.json()}));
  } catch (error) { console.info('LEGONAUT_QUOTE_RESULT ' + JSON.stringify({error:'Sandbox diagnostic failed',phase,kind:error?.name,code:error?.cause?.code})); }
}

if (env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'gelato-quote-pilot' &&
    env.SNXL_CHECKOUT_SMOKE_SHA && env.SNXL_CHECKOUT_SMOKE_SHA === env.VERCEL_GIT_COMMIT_SHA) {
  const {quoteLegonaut} = await import('../lib/legonaut-gelato.mjs');
  const reply = await quoteLegonaut('5XL', {env});
  console.info('LEGONAUT_CHECKOUT_SMOKE ' + JSON.stringify({status:reply.status,...await reply.json()}));
}

if (env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'gelato-quote-pilot' &&
    env.SNXL_STRIPE_SMOKE_SHA && env.SNXL_STRIPE_SMOKE_SHA === env.VERCEL_GIT_COMMIT_SHA) {
  const {startLegonautCheckout}=await import('../lib/legonaut-stripe.mjs');
  const {randomUUID}=await import('node:crypto');
  const res=await startLegonautCheckout({size:'5XL',attempt:randomUUID()},{env,fetcher:async (url,options)=>{
    const response=await fetch(url,options);
    if(url==='https://api.stripe.com/v1/checkout/sessions'&&!response.ok){
      const raw=await response.clone().json().catch(()=>null);
      const e=raw?.error;
      const safe=(x)=>typeof x==='string'&&/^[a-z0-9_\[\].-]{1,125}$/i.test(x)?x:undefined;
      console.info('SNXL_STRIPE_AUTH_DIAGNOSTIC '+JSON.stringify({status:response.status,type:safe(e?.type),code:safe(e?.code),param:safe(e?.param)}));
    }
    if(url==='https://api.stripe.com/v1/checkout/sessions' && response.ok){
      const data=await response.clone().json().catch(()=>null);
      const u=(()=>{try{return new URL(data?.url)}catch{return null}})();
      console.info('SNXL_STRIPE_SHAPE '+JSON.stringify({
        status:response.status,testMode:data?.livemode===false,
        testId:typeof data?.id==='string'&&data.id.startsWith('cs_test_'),
        stripeHost:u?.origin==='https://checkout.stripe.com',
        pathWithSession:typeof data?.id==='string'&&u?.pathname.split('/').includes(data.id),
        knownPrefix:u?.pathname.startsWith('/c/pay/')? 'c-pay':u?.pathname.startsWith('/pay/')?'pay':'other'
      }));
    }
    return response;
  }});
  const result=await res.json();
  console.info('SNXL_STRIPE_TEST '+JSON.stringify({status:res.status,testCheckout:typeof result.url==='string',error:result.error}));
}

if(env.VERCEL_ENV==='preview' && env.VERCEL_GIT_COMMIT_REF==='legonaut-fulfillment-prep' &&
   env.SNXL_GELATO_PREFLIGHT_SHA && env.SNXL_GELATO_PREFLIGHT_SHA===env.VERCEL_GIT_COMMIT_SHA){
  const {getLegonautVariant,sizes}=await import('../lib/legonaut-catalog.mjs');
  const {randomUUID}=await import('node:crypto');
  const key=(env.GELATO_API_KEY??env.GELATO_SANDBOX_API_KEY)?.trim();
  const variants=sizes.map(getLegonautVariant);
  const recipient={country:'US',firstName:'Connection',lastName:'Check',addressLine1:'123 Example Street',
    city:'Austin',state:'TX',postCode:'78701',email:'quote-test@example.com'};
  const send=(url,data)=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json','X-API-KEY':key},
    body:JSON.stringify(data),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!key){console.info('SNXL_GELATO_PREFLIGHT {"error":"missing-gelato-key"}');}
  else try {
    const stock=await send('https://product.gelatoapis.com/v3/stock/region-availability',{products:variants.map(v=>v.productUid)});
    const data=await stock.json().catch(()=>null);
    const results=await Promise.all(variants.map(async v=>{
      const a=data?.productsAvailability?.find(i=>i.productUid===v.productUid);
      const availability=a?.availability;
      const stockStatus=availability?.find(i=>i.stockRegionUid==='US-CA')?.status ?? availability?.find(i=>i.stockRegionUid==='US')?.status;
      const known=['in-stock','out-of-stock','out-of-stock-replenishable','non-stockable','not-found'].includes(stockStatus)?stockStatus:null;
      try {
        const r=await send('https://order.gelatoapis.com/v4/orders:quote',{orderReferenceId:'snxl-readonly-'+randomUUID(),
          customerReferenceId:'snxl-readonly',currency:'USD',allowMultipleQuotes:false,recipient,
          products:[{itemReferenceId:'pilot-tee',productUid:v.productUid,quantity:1,files:[{type:'default',
            url:'https://cdn-origin.gelato-api-dashboard.ie.live.gelato.tech/docs/sample-print-files/logo.png'}]}]});
        const q=(await r.json().catch(()=>null))?.quotes?.find(x=>x.products?.some(p=>p.productUid===v.productUid&&p.currency==='USD'&&Number.isFinite(p.price)));
        const item=q?.products?.find(p=>p.productUid===v.productUid&&p.currency==='USD');
        const ground=q?.shipmentMethods?.filter(m=>['normal','standard'].includes(m.type)&&m.currency==='USD'&&Number.isFinite(m.price)).sort((a,b)=>a.price-b.price)[0];
        return{size:v.size,stock:known,quoteStatus:r.status,product:item?.price??null,ground:ground?.price??null};
      } catch {return{size:v.size,stock:known,quoteStatus:0};}
    }));
    console.info('SNXL_GELATO_PREFLIGHT '+JSON.stringify({stockStatus:stock.status,results}));
  } catch { console.info('SNXL_GELATO_PREFLIGHT {"error":"live-account-read-check-failed"}'); }
}
