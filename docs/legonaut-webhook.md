# Stripe payment webhook and automatic Gelato handoff

The live storefront still uses request forms. The webhook code by itself cannot enable customer checkout or print shirts.

## Follow one payment

1. Stripe sends the original body and its signature to POST /api/stripe/webhook. The route limits the body and always rejects unsigned, malformed, or wrong-environment events. Production verify mode acknowledges signed live events without storing them or talking to Gelato.
2. The Tech Help destination sends thin Checkout events. In fulfillment mode, the server reads the exact Checkout Session from Stripe using its scoped server key; it never follows a URL from the webhook or switches accounts. Verification-only mode does not fetch or store any checkout information.
3. Once live checkout is implemented and enabled, the webhook loads the pending order saved by checkout. The Stripe session ID, order ID, environment, payment state, size, currency and expected amount must agree. Shipping and destination must be saved from the actual buyer quote; the preview Austin quote is not a production rate.
4. The server obtains the approved original print file through a private, time-limited link. The Redis ledger claims the order using SET NX. This is one atomic write, even when two server instances see the same notification. The claim has no automatic expiry.
5. In live mode only, the claimed payment sends one automatic order to Gelato. Preview mode never calls Gelato's create-order API. A failed or ambiguous provider result is marked for reconciliation and is not automatically sent again.
6. Reconcile an uncertain submission by the stable order reference in Gelato order search. Match the exact reference, confirmed product, and one Gelato order ID. Do not blindly retry on a timeout or an immediately empty search. Full automation requires a durable reconciliation process and operator visibility for exceptions.

## Configuration and staging

- Production verification mode: SNXL_FULFILLMENT_MODE=verify and STRIPE_WEBHOOK_SECRET set to that endpoint's signing secret. It cannot create a print order.
- Automatic mode requires the live-checkout feature flag, configured test/live Stripe keys with Checkout Sessions read access, a dedicated private Upstash ledger, and durable private artwork delivery. Pending orders have bounded retention; permanent claims and final status do not contain the shipping address. Do not reuse a preview ledger for real checkout.
- Before enabling: add destination-bound checkout and Stripe tax handling, store pending checkout records, verify real signed delivery, check duplicate and ambiguous outcomes with the actual ledger, connect private printable artwork, and run a dry end-to-end checkout. Then enable automatic fulfillment for the approved product only.
- References: https://docs.stripe.com/checkout/fulfillment ; https://docs.stripe.com/webhooks/signature ; https://dashboard.gelato.com/docs/orders/v4/create/ ; https://dashboard.gelato.com/docs/orders/v4/search/.
