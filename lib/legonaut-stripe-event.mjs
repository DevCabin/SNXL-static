// Only call after verifying the original Stripe-Signature on the raw request.
// The order ledger still makes all fulfillment decisions and deduplicates by order.
const checkoutTypes=new Set(['checkout.session.completed','checkout.session.async_payment_succeeded']);
export async function resolveStripeCheckoutEvent(notification,{live,stripeKey,fetcher=fetch}) {
  if (notification?.livemode!==live) return null;
  if (notification.object==='event') return checkoutTypes.has(notification.type)?notification:null;
  if (notification.object!=='v2.core.event'||typeof notification.type!=='string'||
      !notification.type.startsWith('v1.')) return null;
  const type=notification.type.slice(3);
  if (!checkoutTypes.has(type)) return null;
  const related=notification.related_object, id=related?.id;
  const idPattern=live?/^cs_live_[A-Za-z0-9_]{1,90}$/:/^cs_test_[A-Za-z0-9_]{1,90}$/;
  if(typeof id!=='string'||!idPattern.test(id)||related.type!=='checkout.session'||
     related.url!=='/v1/checkout/sessions/'+id) return null;
  const key=stripeKey?.trim(),keyPattern=live?/^(?:rk|sk)_live_[A-Za-z0-9_]+$/:/^(?:rk|sk)_test_[A-Za-z0-9_]+$/;
  if(!key||!keyPattern.test(key)) throw new Error('Stripe session read is not configured.');
  // Build a fixed Stripe URL; never follow a URL or switch account context from a webhook.
  const res=await fetcher('https://api.stripe.com/v1/checkout/sessions/'+id,{
    method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000),
    headers:{Authorization:'Bearer '+key},
  });
  if(!res.ok) throw new Error('Stripe session lookup failed.');
  const session=await res.json();
  if(session?.object!=='checkout.session'||session.id!==id||session.livemode!==live) {
    throw new Error('Stripe returned an unexpected session.');
  }
  return {object:'event',id:notification.id,livemode:live,type,data:{object:session}};
}
