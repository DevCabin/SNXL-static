# Legonaut checkout: sandbox shipping pilot

The storefront still uses the existing Formspree flow. In the protected `gelato-quote-pilot` Vercel preview, visit `/checkout-preview` to select a black tee and see an Austin sandbox quote. Choose L–3XL for $26.99 or 4XL–5XL for $28.99. This preview does not check worldwide stock or charge taxes, take payment, or submit print orders.

## Follow the request through the code

1. `app/checkout-preview/page.tsx` guards the page and marks it noindex. `components/LegonautQuotePreview.tsx` displays the size selector, prices, test destination, quote button, and errors.
2. `lib/legonaut-catalog.mjs` supplies the size-to-product mapping and prices in integer cents. The API takes only a size, never a browser-supplied price, artwork URL, Gelato product UID, or address.
3. `app/api/gelato/legonaut/route.ts` rejects requests outside the preview, bounds the body, and calls the adapter. `lib/legonaut-gelato.mjs` sends one shirt with the fixed Austin test address and Gelato's public sample image to the **quote-only endpoint**. It only returns the lowest available non-pickup USD quote and does not expose the merchant's production cost or key. The approved Legonaut art was used in a separate one-off quote; this test endpoint does not permanently host it.
4. Run `node --test test/legonaut-gelato.test.mjs`. For local UI development run `SNXL_GELATO_LOCAL_PREVIEW=1 npm run dev`; without the sandbox key, the page works and the quote shows “not configured.” The sandbox key stays server-side and Vercel Preview-scoped.

## Before a customer can buy

Confirm the payment provider, shipping markets and tax settings. Create an order record and calculate price server-side. Use a verified paid webhook, not a success-page redirect, to authorize fulfillment; guard duplicate deliveries with persistent order state. Attach the approved artwork from private production storage, verify real stock and shipping for the selected destination, and start with a reviewable Gelato draft. Test all of that using sandbox credentials before any production rollout. Do not enable this sandbox quote page in production.

## Optional hosted Stripe sandbox step

Set a Preview-only `STRIPE_SECRET_KEY` that begins with `rk_test_` or `sk_test_`. The protected page then offers a Stripe test checkout after a Gelato quote. `app/api/stripe/legonaut/route.ts` permits only the preview's own origin, and `lib/legonaut-stripe.mjs` enforces sandbox keys, quotes shipping again server-side, passes the selected variant's server price, and only redirects to a test Stripe session. The Stripe return page is informational; it does not assert payment or place a Gelato order. This test uses an Austin shipping example even if another test address is entered in Stripe. Run `node --test test/legonaut*.test.mjs`.
