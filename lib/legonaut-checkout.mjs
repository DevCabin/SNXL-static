import {createHash} from 'node:crypto';
import { getLegonautVariant, handle } from './legonaut-catalog.mjs';

const quoteUrl='https://order.gelatoapis.com/v4/orders:quote';
const stripeRoot='https://api.stripe.com/v1';
const mail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const states=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const money=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=500?Math.round(n*100):null;
const value=(obj,k,max)=>typeof obj?.[k]==='string'&&obj[k].trim().length<=max&&!/[\x00-\x1f\x7f]/.test(obj[k])?obj[k].trim():'';

export function checkoutMode(env) {
  if(env.VERCEL_ENV==='production'&&env.SNXL_LEGONAUT_LIVE_CHECKOUT==='1'&&
     env.SNXL_FULFILLMENT_MODE==='live'&&env.SNXL_LEGONAUT_TAX_READY==='1'&&
     env.SNXL_LEGONAUT_ALLOWED_STATES?.trim()&&env.STRIPE_WEBHOOK_SECRET&&
     env.SNXL_ORDER_REDIS_REST_URL&&env.SNXL_ORDER_REDIS_REST_TOKEN&&
     env.SNXL_LEGONAUT_ARTWORK_URL&&env.STRIPE_SECRET_KEY&&
     (env.GELATO_API_KEY||env.GELATO_SANDBOX_API_KEY)) return 'live';
  if(env.VERCEL_ENV==='preview'&&env.VERCEL_GIT_COMMIT_REF==='legonaut-checkout-release'&&
     env.SNXL_LEGONAUT_CHECKOUT_PREVIEW==='1') return 'test';
  return null;
}

export function readCheckoutInput(body) {
  const size=body?.size, variant=getLegonautVariant(size), a=body?.address;
  if(!variant||typeof body.attempt!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.attempt))return null;
  const address={firstName:value(a,'firstName',25),lastName:value(a,'lastName',25),city:value(a,'city',30),
    addressLine1:value(a,'addressLine1',35),addressLine2:value(a,'addressLine2',35),postCode:value(a,'postCode',10),
    state:value(a,'state',2).toUpperCase(),country:'US',email:value(a,'email',150)};
  if(a?.country!=='US'||!address.firstName||!address.lastName||!address.city||!address.addressLine1||
     !mail.test(address.email)||!states.has(address.state)||!/^\d{5}(?:-\d{4})?$/.test(address.postCode)||
     (a.addressLine2&&!address.addressLine2))return null;
  return {variant,address,attempt:body.attempt};
}
export function selectLegonautShipping(data,productUid,itemRef) {
  return (Array.isArray(data?.quotes)?data.quotes:[]).flatMap(q=>{
    if(q?.fulfillmentCountry!=='US'||!q.products?.some(p=>p.itemReferenceId===itemRef&&
      p.productUid===productUid&&p.currency==='USD'&&p.quantity===1&&money(p.price)!==null)||
      !Array.isArray(q.shipmentMethods)) return [];
    return q.shipmentMethods.filter(s=>s.currency==='USD'&&s.type!=='pick_up'&&s.type!=='pickup'&&
      money(s.price)!==null&&/^[a-z0-9_-]{2,95}$/i.test(s.shipmentMethodUid)&&
      typeof s.name==='string'&&s.name.length>=1&&s.name.length<=90).map(s=>({cents:money(s.price),uid:s.shipmentMethodUid,name:s.name}));
  }).sort((a,b)=>a.cents-b.cents)[0]??null;
}

export async function startLegonautSale(body,{env,store,fetcher=fetch}) {
  const mode=checkoutMode(env);
  if(!mode) return json({error:'Checkout is not open.'},404);
  const input=readCheckoutInput(body);
  if(!input) return json({error:'Check the size and shipping address.'},400);
  const {variant,address,attempt}=input, live=mode==='live';
  if(live&&!env.SNXL_LEGONAUT_ALLOWED_STATES.split(',').map(x=>x.trim()).includes(address.state)) {
    return json({error:'Checkout is not available for this shipping state yet.'},422);
  }
  const key=(live?env.STRIPE_SECRET_KEY:env.TEST_SECRET_KEY)?.trim();
  const gelato=(env.GELATO_API_KEY??env.GELATO_SANDBOX_API_KEY)?.trim();
  if(!key||(live?!/^(rk|sk)_live_[a-z0-9_]+$/i.test(key):!/^(rk|sk)_test_[a-z0-9_]+$/i.test(key))||!gelato||!store) {
    return json({error:'Checkout is not configured.'},503);
  }
  const home=live?'https://www.shirtnerdxl.com':/^[a-z0-9-]+\.vercel\.app$/i.test(env.VERCEL_URL??'')?'https://'+env.VERCEL_URL:null;
  if(!home)return json({error:'Open the protected checkout preview.'},503);
  const id='snxl-'+createHash('sha256').update(JSON.stringify([attempt,variant.size,address])).digest('hex').slice(0,38);
  const expectedPrefix=live?'cs_live_':'cs_test_';
  const checkoutUrl=(url,sessionId)=>{
    try {
      const u=new URL(url);
      return u.origin==='https://checkout.stripe.com'&&!u.username&&!u.password&&
        typeof sessionId==='string'&&sessionId.startsWith(expectedPrefix)&&u.pathname.split('/').includes(sessionId)?u.href:null;
    } catch { return null }
  };
  const callStripe=async(path,params,idem)=>{
    const r=await fetcher(stripeRoot+path,{
      method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6500),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/x-www-form-urlencoded',
        'Idempotency-Key':idem,'Stripe-Version':'2026-11-18.endive'},body:new URLSearchParams(params),
    });
    if(!r.ok) throw new Error('Stripe rejected checkout.');
    return r.json();
  };
  try {
    const previous=await store.findPending(id);
    if(previous){
      const url=checkoutUrl(previous.checkoutUrl,previous.sessionId);
      return url?json({url}):json({error:'Start a fresh checkout.'},409);
    }
    const itemRef=id+'-tee';
    const quote=await fetcher(quoteUrl,{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000),
      headers:{'Content-Type':'application/json','X-API-KEY':gelato},
      body:JSON.stringify({orderReferenceId:id,customerReferenceId:id,currency:'USD',allowMultipleQuotes:false,recipient:address,
        products:[{itemReferenceId:itemRef,productUid:variant.productUid,quantity:1}]})});
    if(!quote.ok) return json({error:'Shipping could not be confirmed. No checkout was started.'},502);
    const quoted=await quote.json(), shipping=quoted.orderReferenceId===id?
      selectLegonautShipping(quoted,variant.productUid,itemRef):null;
    if(!shipping) return json({error:'That size cannot currently be shipped to this address.'},422);
    const ship={country:'US',line1:address.addressLine1,line2:address.addressLine2,city:address.city,state:address.state,postal_code:address.postCode};
    const customer=await callStripe('/customers',{
      email:address.email,'shipping[name]':address.firstName+' '+address.lastName,
      ...Object.fromEntries(Object.entries(ship).filter(([,v])=>v).map(([k,v])=>['shipping[address]['+k+']',v])),
      ...(live?{ 'tax[validate_location]':'immediately' }:{}),'metadata[reference]':id,
    },id+'-customer');
    if(customer.livemode!==live||!/^cus_[a-z0-9]+$/i.test(customer.id??''))throw new Error('Stripe customer mismatch.');
    const contact=home+'/products/'+handle;
    const purpose='snxl-legonaut-fulfillment', baseCents=variant.retailCents+shipping.cents;
    const session=await callStripe('/checkout/sessions',{
      mode:'payment',customer:customer.id,client_reference_id:id,
      integration_identifier:'snxl-legonaut-nmbdltxz',
      success_url:contact+'?checkout=returned',cancel_url:contact+'?checkout=canceled',
      'automatic_tax[enabled]':live?'true':'false',
      'line_items[0][price_data][currency]':'usd','line_items[0][price_data][tax_behavior]':'exclusive',
      'line_items[0][price_data][unit_amount]':String(variant.retailCents),'line_items[0][quantity]':'1',
      'line_items[0][price_data][product_data][name]':(live?'':'TEST ONLY: ')+'Legonaut · Black · '+variant.size,
      'line_items[0][price_data][product_data][tax_code]':'txcd_30011000',
      'shipping_options[0][shipping_rate_data][type]':'fixed_amount',
      'shipping_options[0][shipping_rate_data][tax_behavior]':'exclusive',
      'shipping_options[0][shipping_rate_data][fixed_amount][currency]':'usd',
      'shipping_options[0][shipping_rate_data][fixed_amount][amount]':String(shipping.cents),
      'shipping_options[0][shipping_rate_data][display_name]':shipping.name,
      'metadata[purpose]':purpose,'metadata[size]':variant.size,
      // Do not ask Checkout to collect or replace shipping: this locks fulfillment,
      // shipping and Stripe Tax to the address that was already quoted.
    },id+'-checkout-'+shipping.uid+'-'+shipping.cents);
    const url=checkoutUrl(session.url,session.id);
    if(!url||session.livemode!==live||session.status!=='open'||session.currency!=='usd'||
       session.client_reference_id!==id||session.customer!==customer.id||
       session.amount_subtotal!==variant.retailCents||session.total_details?.amount_shipping!==shipping.cents||
       (live&&session.automatic_tax?.enabled!==true)) throw new Error('Stripe session mismatch.');
    if(!await store.savePending({orderId:id,sessionId:session.id,handle,size:variant.size,color:'Black',country:'US',
      quantity:1,itemCents:variant.retailCents,totalCents:baseCents,shippingCents:shipping.cents,customerId:customer.id,
      taxExpected:live,shipmentMethodUid:shipping.uid,address,checkoutUrl:url})){
      const saved=await store.findPending(id);
      if(saved?.sessionId!==session.id||saved.checkoutUrl!==url)throw new Error('Could not save checkout.');
    }
    return json({url});
  } catch {
    return json({error:'Checkout could not be prepared. No payment was taken.'},503);
  }
}
