# Stripe payment webhook and automatic Gelato handoff

The live storefront still uses request forms. The webhook code by itself cannot enable customer checkout or print shirts.

## Follow one payment

1. Stripe sends the original body and its signature to POST /api/stripe/webhook. The route limits the body and always rejects unsigned, malformed, or wrong-environment events. Production verify mode acknowledges signed live events without storing them or talking to Gelato.
2. Once live checkout is implemented and enabled, the webhook loads the pending order saved by checkout. The Stripe session ID, order ID, environment, payment state, size, currency and expected amount must agree. Shipping and destination must be saved from the actual buyer quote; the preview Austin quote is not a production rate.
3. The server obtains the approved original print file through a private, time-limited link. The Redis ledger claims the order using SET NX. This is one atomic write, even when two server instances see the same notification. The claim has no automatic expiry.
4. In live mode only, the claimed payment sends one automatic order to Gelato. Preview mode never calls Gelato's create-order API. A failed or ambiguous provider result is marked for reconciliation and is not automatically sent again.
5. Reconcile an uncertain submission by the stable order reference in Gelato order search. Match the exact reference, confirmed product, and one Gelato order ID. Do not blindly retry on a timeout or an immediately empty search. Full automation requires a durable reconciliation process and operator visibility for exceptions.

## Configuration and staging

- Production verification mode: SNXL_FULFILLMENT_MODE=verify and STRIPE_WEBHOOK_SECRET set to that endpoint's signing secret. It cannot create a print order.
- Automatic mode requires the live-checkout feature flag, configured test/live scopes, a dedicated private Upstash ledger, and durable private artwork delivery. Pending orders have bounded retention; permanent claims and final status do not contain the shipping address. Do not reuse a preview ledger for real checkout.
- Before enabling: add destination-bound checkout and Stripe tax handling, store pending checkout records, verify real signed delivery, check duplicate and ambiguous outcomes with the actual ledger, connect private printable artwork, and run a dry end-to-end checkout. Then enable automatic fulfillment for the approved product only.
- References: https://docs.stripe.com/checkout/fulfillment ; https://docs.stripe.com/webhooks/signature ; https://dashboard.gelato.com/docs/orders/v4/create/ ; https://dashboard.gelato.com/docs/orders/v4/search/.

## Approved artwork and sizing

Prefer an owner-reviewed Gelato design ID in SNXL_LEGONAUT_GELATO_DESIGN_ID. If Gelato needs a file instead, store the approved, placement-checked production file in a dedicated private Blob store. Set SNXL_LEGONAUT_ARTWORK_PATH to a versioned print/legonaut/ PNG or PDF with a content hash in the name, and SNXL_ARTWORK_BLOB_HOST to that exact private store host. The runtime creates a fresh GET-only 24-hour link at fulfillment. Do not set a static signed URL.

The original recovered PNG is not proof of 7½-inch placement. Preview the processed Gelato design on the exact black tee (checking size, position, crop and transparency) before enabling live orders. The Image/print-file path explicitly uses contain/meet rather than default crop; it does not force a physical print size by itself.
