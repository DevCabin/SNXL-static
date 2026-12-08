# Legonaut launch (checkout stays off until end-to-end verification)

Start with the black Legonaut tee in the US. Keep every existing request form as the fallback and only enable sizes whose exact blank and rates pass a live Gelato check. Use $26.99 through 3XL and $28.99 for 4XL/5XL. The Austin sandbox estimate is not a nationwide shipping rate. Checkout must show the actual shipping and tax treatment before taking money.

## Production handoff

1. Keep Stripe's production `STRIPE_SECRET_KEY` and Gelato's live `GELATO_API_KEY` server-only. Quote live stock, actual shipping, and placement for the 7½-inch approved Legonaut art. The previous temporary sandbox artwork URL was deleted; use a private, durable print master and mint scoped, time-limited read links for Gelato.
2. Persist one pending order before opening Stripe. Store the expected server-priced variant, quantity, confirmed destination/shipping option, tax-inclusive total, and Stripe session ID. Store customer details only as long as needed.
3. Add a production Stripe webhook signing secret, separately from the API key. Verify the exact request bytes through `verifyStripeEvent`. Match the payment to that pending order with `isPaidLegonaut`. The Stripe return route is not proof of payment.
4. Use a durable, atomic claim per order. Generate a reviewable Gelato **draft** through `makeGelatoLegonautDraft`. Store its Gelato ID. If the submission result is uncertain, reconcile by the shop order reference before resubmitting. Keep a manual review queue; never auto-print while this gate is in use.
5. In a sandbox, test paid, canceled, incomplete, duplicate webhook, unexpected amount, missing address, and Gelato failure/reconciliation. Verify an actual preview artwork render and a paid test event leading to exactly one draft. Only then enable the live checkout for Legonaut. No custom checkout fallback should silently place paid orders.

The helper in `lib/legonaut-fulfillment.mjs` checks signatures and values and builds draft payloads. It intentionally has no persistence, public route, API key, provider request, or order side effects. Run `node --test test/legonaut-fulfillment.test.mjs`.
