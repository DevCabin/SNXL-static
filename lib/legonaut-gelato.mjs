import { randomUUID } from 'node:crypto';

import {getLegonautVariant} from './legonaut-catalog.mjs';
export const quoteEndpoint = 'https://order.gelatoapis.com/v4/orders:quote';
const sampleArt = 'https://cdn-origin.gelato-api-dashboard.ie.live.gelato.tech/docs/sample-print-files/logo.png';
const recipient = {
  country: 'US', firstName: 'Sandbox', lastName: 'Tester', addressLine1: '123 Example Street',
  city: 'Austin', state: 'TX', postCode: '78701', email: 'quote-test@example.com',
};

const destinations={
  austin:{city:'Austin',state:'TX',postCode:'78701'},
  seattle:{city:'Seattle',state:'WA',postCode:'98101'},
  boston:{city:'Boston',state:'MA',postCode:'02108'},
};
export const pilotDestinations=Object.entries(destinations).map(([id,p])=>({id,label:p.city+', '+p.state+' '+p.postCode}));
const hasDestination=id=>typeof id==='string'&&Object.hasOwn(destinations,id);

export function isPilotEnvironment(env) {
  return (env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'gelato-quote-pilot') ||
    (env.NODE_ENV === 'development' && env.VERCEL_ENV === undefined && env.SNXL_GELATO_LOCAL_PREVIEW === '1');
}

const json = (body, status = 200) => Response.json(body, {status, headers: {'Cache-Control':'no-store'}});
const money = n => Number.isFinite(n) && n >= 0 && n <= 500 ? Math.round(n * 100) : null;

export async function quoteLegonaut(size, {env, fetcher = fetch, destination = "austin"}) {
  if (!isPilotEnvironment(env)) return json({error:'Not found.'},404);
  const variant = getLegonautVariant(size);
  if (!hasDestination(destination)) return json({error:"Choose a test destination."},400);
  if (!variant) return json({error:'Choose a size from L through 5XL.'},400);
  if (!env.GELATO_SANDBOX_API_KEY?.trim()) {
    return json({error:'The sandbox connection is not configured in this preview.'},503);
  }
  const itemReferenceId = 'pilot-tee';
  try {
    const reply = await fetcher(quoteEndpoint,{
      method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
      headers:{'Content-Type':'application/json','X-API-KEY':env.GELATO_SANDBOX_API_KEY.trim()},
      body:JSON.stringify({
        orderReferenceId:'snxl-preview-'+randomUUID(),customerReferenceId:'snxl-sandbox',currency:'USD',
        allowMultipleQuotes:false,recipient:{...recipient,...destinations[destination]},
        products:[{itemReferenceId,productUid:variant.productUid,quantity:1,files:[{type:'default',url:sampleArt}]}],
      }),
    });
    if (!reply.ok) return json({error:'Gelato could not quote this size for the test address.'},502);
    const data = await reply.json();
    for (const quote of Array.isArray(data?.quotes) ? data.quotes : []) {
      const product = Array.isArray(quote?.products) && quote.products.find(p => p?.productUid===variant.productUid &&
        p.itemReferenceId===itemReferenceId && p.quantity===1 && p.currency==='USD' && money(p.price)!==null);
      if (!product || !Array.isArray(quote.shipmentMethods)) continue;
      const shipping = quote.shipmentMethods.filter(m => m?.currency==='USD' &&
        m.type!=='pick_up' && money(m.price)!==null && typeof m.name==='string' && m.name.length<=100)
        .map(m=>({name:m.name,cents:money(m.price),
          minDays:Number.isInteger(m.minDeliveryDays)?m.minDeliveryDays:null,
          maxDays:Number.isInteger(m.maxDeliveryDays)?m.maxDeliveryDays:null})).sort((a,b)=>a.cents-b.cents)[0];
      if (shipping) return json({mode:'sandbox',size:variant.size,retailCents:variant.retailCents,
        destination:pilotDestinations.find(p=>p.id===destination).label, destinationId:destination, shipping, subtotalCents:variant.retailCents+shipping.cents});
    }
    return json({error:'No home-delivery quote was returned for this test.'},502);
  } catch {
    return json({error:'Gelato did not return a usable quote. Try again.'},502);
  }
}
