import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {handle} from '../lib/legonaut-catalog.mjs';
import {verifyStripeEvent,isPaidLegonaut,makeGelatoLegonautDraft} from '../lib/legonaut-fulfillment.mjs';

const order={orderId:'snxl-test-abcdef',sessionId:'cs_test_example',handle,size:'5XL',country:'US',
  color:'Black',quantity:1,itemCents:2899,totalCents:3398,shipmentMethodUid:'usps_ground'};
const event={object:'event',id:'evt_test',type:'checkout.session.completed',livemode:false,data:{object:{
  id:order.sessionId,object:'checkout.session',livemode:false,currency:'usd',mode:'payment',status:'complete',
  payment_status:'paid',amount_subtotal:2899,amount_total:3398,client_reference_id:order.orderId,
  metadata:{purpose:'snxl-legonaut-fulfillment'}}}};
const address={country:'US',state:'TX',city:'Austin',postCode:'78701',email:'quote-test@example.com',
  firstName:'Sandbox',lastName:'Tester',addressLine1:'123 Example Street'};
const art='https://test.private.blob.vercel-storage.com/legonaut.png?temporary=example';
test('stripe signs the exact bytes and events expire',()=>{
  const raw=Buffer.from(JSON.stringify(event));const now=Date.now(),t=Math.floor(now/1000),secret='whsec_mock';
  const sig=createHmac('sha256',secret).update(t+'.').update(raw).digest('hex');
  assert.deepEqual(verifyStripeEvent(raw,'t='+t+',v1='+sig,secret,now),event);
  assert.equal(verifyStripeEvent(Buffer.concat([raw,Buffer.from(' ')]),'t='+t+',v1='+sig,secret,now),null);
  assert.equal(verifyStripeEvent(raw,'t='+t+',v1='+sig,secret,now+301000),null);
});
test('requires matched paid checkout, expected amount, and exact mode',()=>{
  assert.equal(isPaidLegonaut(event,order),true);
  assert.equal(isPaidLegonaut(event,order,{live:true}),false);
  for(const changes of [{payment_status:'unpaid'},{amount_total:1},{client_reference_id:'other'},{mode:'setup'}]){
    assert.equal(isPaidLegonaut({...event,data:{object:{...event.data.object,...changes}}},order),false);
  }
  assert.equal(isPaidLegonaut(event,{...order,sessionId:'cs_test_wrong'}),false);
});
test('generates draft-only Gelato payload for the locked variant and destination',()=>{
  const draft=makeGelatoLegonautDraft(event,order,address,{artworkUrl:art});
  assert.equal(draft.orderType,'draft');assert.equal(draft.shipmentMethodUid,'usps_ground');
  assert.equal(draft.orderReferenceId,order.orderId);
  assert.match(draft.items[0].productUid,/5xl_gco_black/);
  assert.equal(draft.items[0].files[0].url,art);
  assert.equal(makeGelatoLegonautDraft(event,order,{...address,country:'SE'},{artworkUrl:art}),null);
  assert.equal(makeGelatoLegonautDraft(event,order,address,{artworkUrl:'https://example.com/art.png'}),null);
});
