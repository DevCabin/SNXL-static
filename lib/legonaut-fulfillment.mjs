import { createHmac, timingSafeEqual } from 'node:crypto';
import { getLegonautVariant, handle } from './legonaut-catalog.mjs';

// This is a pure gateway, not a route. It neither stores nor sends customer data.
export function verifyStripeEvent(raw, header, secret, now = Date.now()) {
  if (!Buffer.isBuffer(raw) || raw.length > 262144 || typeof header !== 'string' ||
      header.length > 4096 || !/^whsec_[a-z0-9_]+$/i.test(secret ?? '')) return null;
  const fields = header.split(',').map(x => x.trim().split('=', 2));
  const timestamps = fields.filter(([k]) => k === 't');
  if (timestamps.length !== 1 || !/^\d{1,12}$/.test(timestamps[0][1])) return null;
  const t = timestamps[0][1];
  if (Math.abs(Math.floor(now / 1000) - Number(t)) > 300) return null;
  const expected = createHmac('sha256', secret).update(t + '.').update(raw).digest();
  const valid = fields.some(([k,v]) => k === 'v1' && /^[a-f0-9]{64}$/i.test(v) &&
    timingSafeEqual(expected, Buffer.from(v,'hex')));
  if (!valid) return null;
  try {
    const event = JSON.parse(raw.toString('utf8'));
    return ['event', 'v2.core.event'].includes(event?.object) &&
      typeof event.id === 'string' && /^evt_[a-z0-9_]{1,100}$/i.test(event.id) &&
      typeof event.livemode === 'boolean' ? event : null;
  } catch { return null; }
}

// Match a verified successful event to a previously persisted, server-priced checkout.
export function isPaidLegonaut(event, pending, {live = false} = {}) {
  const session = event?.data?.object;
  if (!session || !pending || event.livemode !== live || session.livemode !== live ||
      !['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type) ||
      session.object !== 'checkout.session' || session.mode !== 'payment' ||
      session.status !== 'complete' || session.payment_status !== 'paid' || session.currency !== 'usd' ||
      typeof session.id !== 'string' || !new RegExp('^cs_'+(live?'live':'test')+'_[a-z0-9_]{1,90}$','i').test(session.id) ||
      session.id !== pending.sessionId || pending.handle !== handle || pending.color !== 'Black' ||
      session.metadata?.purpose !== 'snxl-legonaut-fulfillment' ||
      session.client_reference_id !== pending.orderId) return false;
  const expected = getLegonautVariant(pending.size);
  const hasTaxContract=pending.taxExpected===true;
  const td=session.total_details;
  if (hasTaxContract && (session.customer!==pending.customerId ||
      session.automatic_tax?.enabled!==true || session.automatic_tax?.status!=='complete' ||
      !Number.isSafeInteger(td?.amount_tax) || td.amount_tax<0 || td.amount_discount!==0 ||
      !Number.isSafeInteger(pending.shippingCents) || td.amount_shipping!==pending.shippingCents ||
      pending.totalCents!==pending.itemCents+pending.shippingCents)) return false;
  const tax=hasTaxContract?td.amount_tax:0;
  return !!expected && pending.country === 'US' && pending.quantity === 1 &&
    expected.retailCents === pending.itemCents && Number.isSafeInteger(pending.totalCents) &&
    pending.totalCents >= pending.itemCents && session.amount_total === pending.totalCents + tax &&
    session.amount_subtotal === pending.itemCents;
}

const field = (v,len) => typeof v === 'string' && v.trim().length > 0 &&
  v.trim().length <= len && !/[\x00-\x1f\x7f]/.test(v);
const states=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));

// Construct a reviewable draft only. Caller must use durable locking by Stripe session ID;
// after an uncertain Gelato response, reconcile the order reference before attempting a retry.
export function makeGelatoLegonautDraft(event, pending, address, {live = false, artworkUrl} = {}) {
  if (!isPaidLegonaut(event,pending,{live}) || !address || address.country !== 'US' ||
      !states.has(address.state) || !/^\d{5}(?:-\d{4})?$/.test(address.postCode) ||
      !field(address.firstName,25) || !field(address.lastName,25) ||
      !field(address.addressLine1,35) || !field(address.city,30) ||
      (address.addressLine2 && !field(address.addressLine2,35)) ||
      !field(address.email,150) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.email) ||
      !/^snxl-[a-z0-9-]{8,80}$/i.test(pending.orderId) || !/^[a-z0-9_-]{2,95}$/i.test(pending.shipmentMethodUid)) return null;
  let art;
  try { art = new URL(artworkUrl); } catch { return null; }
  if (art.protocol !== 'https:' || art.username || art.password ||
      !art.hostname.endsWith('.private.blob.vercel-storage.com')) return null;
  const variant = getLegonautVariant(pending.size);
  return {
    orderType:'draft', orderReferenceId:pending.orderId, customerReferenceId:pending.orderId, currency:'USD',
    shipmentMethodUid:pending.shipmentMethodUid,
    shippingAddress:{country:'US',state:address.state,postCode:address.postCode,city:address.city.trim(),
      firstName:address.firstName.trim(),lastName:address.lastName.trim(),addressLine1:address.addressLine1.trim(),
      ...(address.addressLine2 ? {addressLine2:address.addressLine2.trim()}:{}),email:address.email.trim()},
    items:[{itemReferenceId:pending.orderId+'-tee',productUid:variant.productUid,quantity:1,
      files:[{type:'default',url:art.href}]}],
  };
}
