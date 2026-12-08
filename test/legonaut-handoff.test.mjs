import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {handle} from '../lib/legonaut-catalog.mjs';
import {deliverPaidLegonaut} from '../lib/legonaut-handoff.mjs';
import {createLegonautOrderStore} from '../lib/legonaut-order-store.mjs';

const now=Date.now(),secret='whsec_mock';
const pending={orderId:'snxl-9876-abcd',handle,size:'5XL',country:'US',color:'Black',quantity:1,itemCents:2899,totalCents:3398,
  shipmentMethodUid:'usps_ground',address:{country:'US',state:'TX',city:'Austin',postCode:'78701',email:'quote-test@example.com',
    firstName:'Sandbox',lastName:'Tester',addressLine1:'123 Example Street'}};
const art='https://test.private.blob.vercel-storage.com/legonaut.png?temporary=example';
function fixture(live=false,payment_status='paid'){
  const sessionId=live?'cs_live_example':'cs_test_example';
  const event={object:'event',id:'evt_test',type:'checkout.session.completed',livemode:live,data:{object:{
    id:sessionId,object:'checkout.session',livemode:live,currency:'usd',mode:'payment',status:'complete',
    payment_status,amount_subtotal:2899,amount_total:3398,client_reference_id:pending.orderId,metadata:{purpose:'snxl-legonaut-fulfillment'}}}};
  const raw=Buffer.from(JSON.stringify(event)),t=Math.floor(now/1000);
  const sig='t='+t+',v1='+createHmac('sha256',secret).update(t+'.').update(raw).digest('hex');
  let claimed=false,record;
  const store={findPending:async()=>({...pending,sessionId}),claim:async()=>{if(claimed)return false;claimed=true;return true;},
    finish:async(id,result)=>{record=result;}};
  return {raw,sig,record:()=>record,args:{mode:live?'live':'test',siteEnabled:live,environment:live?'production':'preview',
    now,secret,artwork:async()=>art,store,gelatoKey:'mock-secret',fetcher:async()=>assert.fail('Unexpected provider call')}};
}
test('sandbox paid and duplicate events never hit the Gelato write endpoint',async()=>{
  const f=fixture();
  assert.equal((await (await deliverPaidLegonaut(f.raw,f.sig,f.args)).json()).state,'test-confirmed');
  assert.equal((await (await deliverPaidLegonaut(f.raw,f.sig,f.args)).json()).state,'already-claimed');
});
test('unpaid, unsigned, and disabled events cannot create an order',async()=>{
  const f=fixture(false,'unpaid');
  assert.equal((await (await deliverPaidLegonaut(f.raw,f.sig,f.args)).json()).state,'ignored');
  assert.equal((await deliverPaidLegonaut(f.raw,'bad',f.args)).status,400);
  const g=fixture(true);
  assert.equal((await deliverPaidLegonaut(g.raw,g.sig,{...g.args,siteEnabled:false})).status,404);
});
test('concurrent deliveries send one correctly mapped order only after live checkout is paid',async()=>{
  const f=fixture(true);let calls=0;
  f.args.fetcher=async(url,opts)=>{
    calls++;
    assert.equal(url,'https://order.gelatoapis.com/v4/orders');
    const item=JSON.parse(opts.body);
    assert.equal(item.orderType,'order');
    assert.equal(item.orderReferenceId,pending.orderId);
    assert.match(item.items[0].productUid,/5xl_gco_black/);
    return Response.json({orderType:'order',id:'gelato-test-id',orderReferenceId:pending.orderId});
  };
  const received=await Promise.all([deliverPaidLegonaut(f.raw,f.sig,f.args),deliverPaidLegonaut(f.raw,f.sig,f.args)]);
  const states=await Promise.all(received.map(x=>x.json()));
  assert.deepEqual(states.map(x=>x.state).sort(),['already-claimed','submitted']);
  assert.equal(calls,1);
  assert.equal(f.record().gelatoOrderId,'gelato-test-id');
});
test('ambiguous Gelato result goes to reconciliation and is not blindly retried',async()=>{
  const f=fixture(true);let calls=0;
  f.args.fetcher=async()=>{calls++;throw new Error('simulated timeout');};
  assert.equal((await (await deliverPaidLegonaut(f.raw,f.sig,f.args)).json()).state,'reconcile');
  assert.equal((await (await deliverPaidLegonaut(f.raw,f.sig,f.args)).json()).state,'already-claimed');
  assert.equal(calls,1);
});
test('durable ledger claims the order using Redis SET NX without an expiry',async()=>{
  let seen;
  const ledger=createLegonautOrderStore({url:'https://test.upstash.io',token:'fake',mode:'live',
    fetcher:async(_url,req)=>{seen=JSON.parse(req.body);return Response.json({result:'OK'});}});
  assert.equal(await ledger.claim(pending.orderId,'evt_test'),true);
  assert.deepEqual([seen[0],seen[1],seen[3],seen.length],['SET','snxl:legonaut:v1:live:claim:'+pending.orderId,'NX',4]);
});

function thinFixture(f,patch={}) {
  const {data:{object:session},livemode}=JSON.parse(f.raw);
  const ref={type:'checkout.session',id:session.id,url:'/v1/checkout/sessions/'+session.id};
  const notification={object:'v2.core.event',id:'evt_thin_example',type:'v1.checkout.session.completed',
    livemode,related_object:ref,...patch};
  const raw=Buffer.from(JSON.stringify(notification)),t=Math.floor(now/1000);
  const sig='t='+t+',v1='+createHmac('sha256',secret).update(t+'.').update(raw).digest('hex');
  return {raw,sig,session,ref};
}
test('verified thin notification fetches the exact Stripe session; snapshot replay cannot double-submit',async()=>{
  const f=fixture(true), t=thinFixture(f);
  let reads=0, writes=0;
  f.args.stripeKey='rk_live_example';
  f.args.fetcher=async(url,req)=>{
    if(req.method==='GET'){
      reads++;
      assert.equal(url,'https://api.stripe.com/v1/checkout/sessions/cs_live_example');
      assert.equal(req.redirect,'error');
      assert.equal(req.headers.Authorization,'Bearer rk_live_example');
      return Response.json(t.session);
    }
    assert.equal(url,'https://order.gelatoapis.com/v4/orders');
    writes++;
    return Response.json({orderType:'order',id:'gelato-test-id',orderReferenceId:pending.orderId});
  };
  assert.equal((await(await deliverPaidLegonaut(t.raw,t.sig,f.args)).json()).state,'submitted');
  assert.equal((await(await deliverPaidLegonaut(f.raw,f.sig,f.args)).json()).state,'already-claimed');
  assert.deepEqual([reads,writes],[1,1]);
});
test('thin read fails closed and remains retryable; unchecked references and signatures make no API calls',async()=>{
  const f=fixture(true), t=thinFixture(f);
  let reads=0;
  f.args.stripeKey='rk_live_example';
  f.args.fetcher=async()=>{reads++;return new Response(null,{status:403});};
  assert.equal((await deliverPaidLegonaut(t.raw,'bad',f.args)).status,400);
  const bad=thinFixture(f,{related_object:{...t.ref,url:'https://example.com/other'}});
  assert.equal((await(await deliverPaidLegonaut(bad.raw,bad.sig,f.args)).json()).state,'ignored');
  assert.equal(reads,0);
  assert.equal((await deliverPaidLegonaut(t.raw,t.sig,f.args)).status,503);
  assert.equal((await deliverPaidLegonaut(t.raw,t.sig,f.args)).status,503);
  assert.equal(reads,2);
});
