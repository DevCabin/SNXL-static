import test from 'node:test';
import assert from 'node:assert/strict';
import { checkoutMode,startLegonautSale } from '../lib/legonaut-checkout.mjs';
import { isPaidLegonaut } from '../lib/legonaut-fulfillment.mjs';

const env={VERCEL_ENV:'production',SNXL_FULFILLMENT_MODE:'live',SNXL_LEGONAUT_LIVE_CHECKOUT:'1',
  SNXL_LEGONAUT_TAX_READY:'1',SNXL_LEGONAUT_ALLOWED_STATES:'TX',STRIPE_WEBHOOK_SECRET:'whsec_demo',
  SNXL_ORDER_REDIS_REST_URL:'https://demo.upstash.io',SNXL_ORDER_REDIS_REST_TOKEN:'demo',
  SNXL_LEGONAUT_ARTWORK_URL:'https://demo.private.blob.vercel-storage.com/example.png',STRIPE_SECRET_KEY:'rk_live_demo',
  GELATO_SANDBOX_API_KEY:'demo'};
const address={firstName:'Sample',lastName:'Customer',addressLine1:'123 Example Street',
  city:'Austin',state:'TX',postCode:'78701',country:'US',email:'customer@example.com'};
const input={size:'5XL',address,attempt:'aed0d153-43b1-435b-b6fa-d56b42a108c9',amount:1};
test('checkout fails closed unless tax, fulfillment and private ledger are explicitly ready',async()=>{
  for(const k of ['SNXL_LEGONAUT_TAX_READY','SNXL_FULFILLMENT_MODE','SNXL_ORDER_REDIS_REST_TOKEN','SNXL_LEGONAUT_ARTWORK_URL']) {
    assert.equal(checkoutMode({...env,[k]:undefined}),null);
    assert.equal((await startLegonautSale(input,{env:{...env,[k]:undefined},fetcher:()=>assert.fail()})).status,404);
  }
  assert.equal((await startLegonautSale({...input,address:{...address,state:'WA'}},{env,fetcher:()=>assert.fail()})).status,422);
});
test('recipient and retail price bind the quote, Stripe session and pending record',async()=>{
  const calls=[];
  let pending;
  const store={findPending:async()=>pending,savePending:async p=>{pending=p;return true}};
  const fetcher=async(url,opts)=>{
    calls.push(url);
    if(url.includes('gelatoapis')){
      const body=JSON.parse(opts.body);
      assert.equal(body.recipient.postCode,'78701');assert.equal(body.recipient.addressLine1,address.addressLine1);
      assert.match(body.products[0].productUid,/5xl_gco_black/);
      return Response.json({orderReferenceId:body.orderReferenceId,quotes:[{fulfillmentCountry:'US',
        products:[{...body.products[0],price:20.59,currency:'USD'}],shipmentMethods:[
          {name:'Pickup',type:'pick_up',price:0,currency:'USD',shipmentMethodUid:'pickup'},
          {name:'Ground',type:'normal',price:4.99,currency:'USD',shipmentMethodUid:'ground'},
        ]}]});
    }
    if(url.endsWith('/customers')){
      assert.equal(opts.body.get('shipping[address][postal_code]'),'78701');
      return Response.json({id:'cus_demo',livemode:true});
    }
    const body=opts.body;
    assert.equal(body.get('line_items[0][price_data][unit_amount]'),'2899');
    assert.equal(body.get('shipping_options[0][shipping_rate_data][fixed_amount][amount]'),'499');
    assert.equal(body.get('automatic_tax[enabled]'),'true');
    assert.equal(body.get('shipping_address_collection[allowed_countries][0]'),null);
    return Response.json({id:'cs_live_demo',url:'https://checkout.stripe.com/c/pay/cs_live_demo',
      livemode:true,status:'open',currency:'usd',client_reference_id:body.get('client_reference_id'),customer:'cus_demo',
      amount_subtotal:2899,total_details:{amount_shipping:499},automatic_tax:{enabled:true}});
  };
  assert.equal((await startLegonautSale(input,{env,store,fetcher})).status,200);
  assert.equal((await startLegonautSale(input,{env,store,fetcher})).status,200);
  assert.equal(calls.length,3);
  const session={id:pending.sessionId,object:'checkout.session',livemode:true,currency:'usd',mode:'payment',
    status:'complete',payment_status:'paid',amount_subtotal:2899,amount_total:3668,
    automatic_tax:{enabled:true,status:'complete'},total_details:{amount_tax:270,amount_shipping:499,amount_discount:0},
    customer:'cus_demo',client_reference_id:pending.orderId,metadata:{purpose:'snxl-legonaut-fulfillment'}};
  const paid=s=>isPaidLegonaut({object:'event',livemode:true,type:'checkout.session.completed',data:{object:s}},pending,{live:true});
  assert.equal(paid(session),true);
  assert.equal(paid({...session,automatic_tax:{enabled:true,status:'requires_location_inputs'}}),false);
  assert.equal(paid({...session,total_details:{...session.total_details,amount_shipping:0}}),false);
  assert.equal(paid({...session,customer:'cus_other'}),false);
});
