import test from 'node:test';
import assert from 'node:assert/strict';
import {getLegonautVariant} from '../lib/legonaut-catalog.mjs';
import {quoteEndpoint,quoteLegonaut,isPilotEnvironment} from '../lib/legonaut-gelato.mjs';

const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'gelato-quote-pilot',GELATO_SANDBOX_API_KEY:'fake-sandbox-test-key'};
const fail=()=>assert.fail('unexpected external request');
test('locked to the one preview branch and explicit local development',()=>{
  assert.equal(isPilotEnvironment(env),true);
  assert.equal(isPilotEnvironment({...env,VERCEL_ENV:'production'}),false);
  assert.equal(isPilotEnvironment({...env,VERCEL_GIT_COMMIT_REF:'another'}),false);
  assert.equal(isPilotEnvironment({NODE_ENV:'development',SNXL_GELATO_LOCAL_PREVIEW:'1'}),true);
});
test('price tiers and exact mapped black 5XL UID',()=>{
  assert.equal(getLegonautVariant('3XL').retailCents,2699);
  assert.equal(getLegonautVariant('4XL').retailCents,2899);
  assert.equal(getLegonautVariant('5XL').productUid,'apparel_product_gca_t-shirt_gsc_crewneck_gcu_unisex_gqa_prm_gsi_5xl_gco_black_gpr_4-0_bella-and-canvas_3001');
  assert.equal(getLegonautVariant('6XL'),null);
});
test('production, invalid variants and missing credentials fail before request',async()=>{
  assert.equal((await quoteLegonaut('5XL',{env:{...env,VERCEL_ENV:'production'},fetcher:fail})).status,404);
  assert.equal((await quoteLegonaut('6XL',{env,fetcher:fail})).status,400);
  assert.equal((await quoteLegonaut('5XL',{env:{...env,GELATO_SANDBOX_API_KEY:''},fetcher:fail})).status,503);
});
test('quotes only, uses a fixed test address, and returns lowest non-pickup price',async()=>{
  const result=await quoteLegonaut('5XL',{env,fetcher:async(url,options)=>{
    assert.equal(url,quoteEndpoint);
    assert.equal(options.method,'POST');
    assert.equal(options.headers['X-API-KEY'],env.GELATO_SANDBOX_API_KEY);
    const body=JSON.parse(options.body);
    assert.equal(body.recipient.postCode,'78701');
    assert.equal(body.products[0].quantity,1);
    return Response.json({quotes:[{products:[{...body.products[0],price:20.59,currency:'USD'}],
      shipmentMethods:[{name:'Pickup',price:2,type:'pick_up',currency:'USD'},
        {name:'Ground',price:4.99,currency:'USD',minDeliveryDays:8,maxDeliveryDays:9},
        {name:'Priority',price:11.71,currency:'USD'}]}]});
  }});
  assert.equal(result.status,200);
  const out=await result.json();
  assert.equal(out.retailCents,2899);
  assert.equal(out.subtotalCents,3398);
  assert.equal(out.shipping.name,'Ground');
  assert.equal('productPrice' in out,false);
});
test('upstream errors and mismatched quotes fail safely',async()=>{
  assert.equal((await quoteLegonaut('5XL',{env,fetcher:async()=>new Response('',{status:429})})).status,502);
  assert.equal((await quoteLegonaut('5XL',{env,fetcher:async()=>Response.json({quotes:[{products:[],shipmentMethods:[]}]})})).status,502);
});
