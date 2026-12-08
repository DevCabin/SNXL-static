import {getLegonautVariant} from './legonaut-catalog.mjs';
import {isPilotEnvironment,quoteLegonaut} from './legonaut-gelato.mjs';

const json = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const sessionEndpoint='https://api.stripe.com/v1/checkout/sessions';

export async function startLegonautCheckout({size,attempt}, {env,fetcher=fetch,getQuote=quoteLegonaut}) {
  if (!isPilotEnvironment(env)) return json({error:'Not found.'},404);
  const variant = getLegonautVariant(size);
  if (!variant || typeof attempt!=='string' || !/^[0-9a-f-]{36}$/i.test(attempt)) return json({error:'Invalid size or checkout attempt.'},400);
  const key=env.TEST_SECRET_KEY?.trim();
  if (!key || !/^(rk|sk)_test_[A-Za-z0-9]+$/.test(key)) return json({error:'Add a Stripe sandbox API key to this Vercel preview.'},503);
  const host=env.VERCEL_URL;
  if (!host || !/^[a-z0-9-]+\.vercel\.app$/i.test(host)) return json({error:'Open this test from its Vercel preview.'},503);
  const quote=await getQuote(size,{env,fetcher});
  if (!quote.ok) return json({error:'Gelato shipping is unavailable. No checkout was started.'},502);
  const data=await quote.json();
  const cents=data?.shipping?.cents;
  if (data.size!==size || !Number.isSafeInteger(cents) || cents<0 || cents>50000) {
    return json({error:'The shipping estimate could not be validated.'},502);
  }

  const root='https://'+host+'/checkout-preview';
  const body=new URLSearchParams({
    mode:'payment',
    success_url:root+'?result=returned',
    cancel_url:root+'?result=canceled',
    'line_items[0][price_data][currency]':'usd',
    'line_items[0][price_data][product_data][name]':'TEST ONLY: Legonaut · Black · '+size,
    'line_items[0][price_data][unit_amount]':String(variant.retailCents),
    'line_items[0][quantity]':'1',
    'shipping_address_collection[allowed_countries][0]':'US',
    'shipping_options[0][shipping_rate_data][type]':'fixed_amount',
    'shipping_options[0][shipping_rate_data][fixed_amount][amount]':String(cents),
    'shipping_options[0][shipping_rate_data][fixed_amount][currency]':'usd',
    'shipping_options[0][shipping_rate_data][display_name]':'Sandbox shipping (Austin example)',
    'metadata[purpose]':'snxl-legonaut-test-only',
    'metadata[size]':size,
  });
  try {
    const response=await fetcher(sessionEndpoint,{
      method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/x-www-form-urlencoded',
        'Idempotency-Key':'snxl-test-'+size+'-'+cents+'-'+attempt},
      body,
    });
    if (response.status===403) return json({error:'Stripe denied the requested sandbox permission.'},502);
    if (!response.ok) return json({error:'Stripe did not create a sandbox checkout.'},502);
    const session=await response.json();
    const url=new URL(session.url);
    if (session.livemode!==false || !session.id?.startsWith('cs_test_') || url.origin!=='https://checkout.stripe.com' ||
        !['/c/pay/'+session.id,'/pay/'+session.id,'/c/session/'+session.id,'/session/'+session.id].includes(url.pathname)) return json({error:'Stripe did not return a valid sandbox checkout.'},502);
    return json({url:url.href});
  } catch {
    return json({error:'Stripe sandbox checkout is unavailable.'},502);
  }
}
