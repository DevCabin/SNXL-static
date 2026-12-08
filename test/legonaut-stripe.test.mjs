import test from 'node:test';
import assert from 'node:assert/strict';
import {startLegonautCheckout,verifyLegonautSandboxReceipt} from '../lib/legonaut-stripe.mjs';
const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'gelato-quote-pilot',TEST_SECRET_KEY:'rk_test_fake',VERCEL_URL:'snxl-checkout-example.vercel.app'};
const attempt='0c6f8f2a-6543-44f7-be39-e23948a307eb';
const getQuote=async(size,{destination})=>Response.json({size,destinationId:destination,shipping:{cents:499}});
test('cannot reach Stripe with live key or from production',async()=>{
  const fetcher=()=>assert.fail('unexpected external call');
  for(const [over,status] of [[{TEST_SECRET_KEY:'rk_live_fake'},503],[{VERCEL_ENV:'production'},404]]) {
    assert.equal((await startLegonautCheckout({size:'5XL',attempt},{env:{...env,...over},getQuote,fetcher})).status,status);
  }
});
test('prices and shipping come from the server, not the browser',async()=>{
  const r=await startLegonautCheckout({size:'5XL',attempt},{env,getQuote,fetcher:async(url,request)=>{
    assert.equal(url,'https://api.stripe.com/v1/checkout/sessions');
    assert.equal(request.body.get('line_items[0][price_data][unit_amount]'),'2899');
    assert.equal(request.body.get('shipping_options[0][shipping_rate_data][fixed_amount][amount]'),'499');
    assert.equal(request.body.get('shipping_address_collection[allowed_countries][0]'),'US');
    assert.ok(request.headers['Idempotency-Key'].includes(attempt));
    return Response.json({livemode:false,id:'cs_test_example',url:'https://checkout.stripe.com/c/pay/cs_test_example'});
  }});
  assert.equal(r.status,200);
  assert.equal((await r.json()).url,'https://checkout.stripe.com/c/pay/cs_test_example');
});
test('shipping failure does not open a payment session; live result refuses redirect',async()=>{
  assert.equal((await startLegonautCheckout({size:'L',attempt},{env,
    getQuote:async()=>new Response(null,{status:502}),fetcher:()=>assert.fail()})).status,502);
  assert.equal((await startLegonautCheckout({size:'L',attempt},{env,getQuote,
    fetcher:async()=>Response.json({livemode:true,id:'cs_live_example',url:'https://checkout.stripe.com/c/pay/cs_live_example'})})).status,502);
});

test('sandbox receipt verifies with Stripe and refuses live, unpaid, or unrelated sessions',async()=>{
  const id='cs_test_example';
  const fixture={id,object:'checkout.session',livemode:false,mode:'payment',status:'complete',
    payment_status:'paid',currency:'usd',amount_subtotal:2899,amount_total:3398,
    metadata:{purpose:'snxl-legonaut-test-only',size:'5XL',destination:'austin'}};
  const fetcher=async url=>{
    assert.equal(url,'https://api.stripe.com/v1/checkout/sessions/'+id);
    return Response.json(fixture);
  };
  assert.equal((await verifyLegonautSandboxReceipt(id,{env,fetcher})).totalCents,3398);
  for(const patch of [{livemode:true},{payment_status:'unpaid'},{metadata:{purpose:'wrong'}}]){
    assert.equal(await verifyLegonautSandboxReceipt(id,{env,fetcher:async()=>Response.json({...fixture,...patch})}),null);
  }
  assert.equal(await verifyLegonautSandboxReceipt('cs_live_something',{env,fetcher:()=>assert.fail()}),null);
});
