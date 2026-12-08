import { randomUUID } from 'node:crypto';
import { isPilotEnvironment } from '../lib/legonaut-gelato.mjs';
import { startLegonautCheckout } from '../lib/legonaut-stripe.mjs';

// This one release check is safe to repeat. It starts a Stripe test session
// but does not complete payment or call Gelato's order API.
const env=process.env;
if(isPilotEnvironment(env)&&env.VERCEL_GIT_COMMIT_MESSAGE?.startsWith('Test-only Legonaut checkout experiment')){
  const allowed=new Set(['https://order.gelatoapis.com/v4/orders:quote','https://api.stripe.com/v1/checkout/sessions']);
  const fetcher=async(url,opts)=>{
    if(!allowed.has(url)||opts.method!=='POST')throw new Error('Experiment provider scope violation.');
    const response=await fetch(url,opts);
    if(!response.ok){
      // Print status and provider error code only. Never log credentials or URLs with session tokens.
      const error=await response.clone().json().catch(()=>null);
      const code=error?.error?.code??error?.code;
      console.info('Legonaut experiment provider response', response.status,
        typeof code==='string'&&/^[a-z0-9_-]{1,80}$/i.test(code)?code:'');
    }
    return response;
  };
  const r=await startLegonautCheckout({size:'5XL',destination:'austin',attempt:randomUUID()},{env,fetcher});
  if(r.status!==200)throw new Error('Legonaut experiment failed to create a test checkout (HTTP '+r.status+').');
  console.info('Legonaut experiment smoke: Gelato shipping quote and Stripe sandbox session verified. No charge or print order.');
}
