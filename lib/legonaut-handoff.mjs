import {verifyStripeEvent,isPaidLegonaut,makeGelatoLegonautDraft} from './legonaut-fulfillment.mjs';

import {resolveStripeCheckoutEvent} from './legonaut-stripe-event.mjs';

const ordersEndpoint = 'https://order.gelatoapis.com/v4/orders';
const safeId = /^[a-zA-Z0-9_-]{8,100}$/;
const validRef = /^snxl-[A-Za-z0-9-]{8,80}$/;
const response=(status,state)=>Response.json({state},{status,headers:{'Cache-Control':'no-store'}});

export async function deliverPaidLegonaut(raw,signature,{
  mode,environment,siteEnabled=false,secret,store,artwork,gelatoKey,stripeKey,fetcher=fetch,now=Date.now(),
}) {
  if (mode!=='test' && mode!=='live') return response(404,'disabled');
  if ((mode==='live' && (environment!=='production' || !siteEnabled)) ||
      (mode==='test' && environment!=='preview')) return response(404,'disabled');
  if (!secret || !store || !artwork) return response(503,'not-configured');
  if (mode==='live' && !gelatoKey?.trim()) return response(503,'not-configured');
  const notification=verifyStripeEvent(raw,signature,secret,now);
  if (!notification) return response(400,'invalid-signature');
  const live=mode==='live';
  let event;
  try { event=await resolveStripeCheckoutEvent(notification,{live,stripeKey,fetcher}); }
  catch { return response(503,'stripe-session-unavailable'); }
  if (!event) return response(200,'ignored');
  const session=event.data?.object;
  // Test checkouts from the current demonstration are not fulfillment events.
  if (event.livemode!==live || !['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type) ||
      session?.payment_status!=='paid' || session.metadata?.purpose!=='snxl-legonaut-fulfillment') return response(200,'ignored');
  const orderRef=session.client_reference_id;
  if (typeof orderRef!=='string'||!validRef.test(orderRef)) return response(200,'ignored');
  let pending;
  let payload;
  try{
    pending=await store.findPending(orderRef);
    if (!pending) return response(503,'order-not-ready');
    if (!isPaidLegonaut(event,pending,{live})) return response(409,'payment-mismatch');
    // Recipient address comes from the already-quoted checkout record, not from arbitrary webhook metadata.
    payload=makeGelatoLegonautDraft(event,pending,pending.address,{live,artworkUrl:await artwork(pending)});
    if (!payload) return response(503,'order-details-incomplete');
    if (!await store.claim(orderRef,event.id)) return response(200,'already-claimed');
  }catch{return response(503,'ledger-or-artwork-unavailable');}

  // Preview is a true dry run. It must never touch the Gelato write API, even if someone
  // mistakenly configures a live Gelato key in the Preview environment.
  if(!live){
    try{await store.finish(orderRef,{status:'test-confirmed',at:new Date(now).toISOString()});}
    catch{return response(503,'ledger-unavailable');}
    return response(200,'test-confirmed');
  }

  let result={status:'reconcile',at:new Date(now).toISOString()};
  try{
    const r=await fetcher(ordersEndpoint,{
      method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
      headers:{'Content-Type':'application/json','X-API-KEY':gelatoKey.trim()},
      // The operator opted in to automatic print orders after payment.
      body:JSON.stringify({...payload,orderType:'order'}),
    });
    const data=await r.json().catch(()=>null);
    if(r.ok&&data?.orderReferenceId===orderRef&&typeof data.id==='string'&&safeId.test(data.id)&&
       data.orderType==='order'){
      result={...result,status:'submitted',gelatoOrderId:data.id};
    }
  }catch{/* Ambiguous submissions stay claimed; reconcile with Gelato before a manual retry. */}
  try{await store.finish(orderRef,result);}
  catch{return response(503,'ledger-unavailable');}
  return response(200,result.status);
}
