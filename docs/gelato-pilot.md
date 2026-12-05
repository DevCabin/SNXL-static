# ShirtNerdXL: Gelato quote pilot

## What's connected

The storefront still sends Formspree requests. Customers do not pay or talk to Gelato from the site. This first integration lets the owner test a quote for **one exact shirt, size and color**, using a synthetic US recipient. It does not create a draft, a test order, or a print job. There is no order-creation code.

## Walk through a request

1. `app/api/gelato/quote/route.ts` exposes a POST handler. It reads the shop's generated catalog on the server and hands off to `lib/gelato-quote.mjs`.
2. The helper checks the environment and owner token before it does any work. With no config, or on production, the route returns 404. It does not read a request body.
3. The server-only variant names a storefront handle and supported size but uses a **separately verified Gelato product UID** for the exact shirt style, size, color, and printing configuration. The catalog's exported UUIDs and mockups are not substitutes for the API UID or artwork.
4. The helper sends the single, server-configured product to [Gelato's quote endpoint](https://dashboard.gelato.com/docs/orders/v4/quote/). It returns the product cost, shipping prices and estimated delivery days if Gelato returns them. These are estimates in the currencies returned by Gelato, not retail checkout totals.

## Set up one preview

1. Use the [Gelato sandbox workflow](https://support.gelato.com/en/articles/8996575-do-you-have-a-sandbox-environment): use a separate Gelato account with no payment method, and generate its API key under Developer → API Keys. Do not use the live key.
2. Choose one published design. In Gelato's catalog, locate the exact blank/style, size and color you plan to fulfill. Copy its product UID, then use the original, print-ready front artwork on an HTTPS URL Gelato can reach. Do not use the storefront mockup. Check Gelato's print area and file requirements for that variant.
3. In Vercel, set the following **for Preview only**, preferably scoped to the `gelato-quote-pilot` branch. Locally use the same variables in `.env.local` and run `npm run dev`. Do not put a secret in Git, use a `NEXT_PUBLIC_` prefix, or paste a key into chat.

| Variable | Value |
| --- | --- |
| `GELATO_PILOT_ENABLED` | `1` |
| `GELATO_SANDBOX_API_KEY` | Gelato key from the account without a payment method |
| `SNXL_QUOTE_TOKEN` | Independently generated random owner token, at least 32 characters |
| `GELATO_PILOT_VARIANT` | JSON with `handle`, `size`, `color`, `productUid`, and `artworkUrl` |

Example shape only; replace all variant values with the verified ones:

```json
{"handle":"real-store-handle","size":"XL","color":"Verified color","productUid":"apparel_UID_FROM_GELATO","artworkUrl":"https://example.com/print-ready-front.png"}
```

4. Redeploy the preview after setting the variables. Send an empty POST to `/api/gelato/quote` with `Authorization: Bearer <SNXL_QUOTE_TOKEN>`. If Vercel itself protects the preview, use authenticated preview access or run locally; do not switch off project protection to make the pilot work. A 404 means not enabled or unauthorized; 503 means the variant configuration is missing or invalid; 502 means Gelato declined or did not supply a usable quote. The fixture uses an example Austin address. If Gelato rejects the address, agree on a valid business test destination before changing it. Do not use a customer address.
5. Compare the quoted item and delivery options against the dashboard. Check negative paths with `node --test test/gelato-quote.test.mjs`, then run `npm run build && npm run validate`. Tests use a fake Gelato response. Only a credentialed preview request proves the real quote works.

Before expanding the pilot, build an explicit variant map and verify print-ready assets for each combination. Keep quote prices separate from customer prices. Order creation and any real fulfillment must remain off until a separate workflow is approved and tested.

### One-off Preview verification

If Preview authentication prevents a direct test, the build can run the same quote handler server-side without weakening protection. Set `GELATO_PILOT_SMOKE_SHA` on the pilot branch to the exact commit to check, then deploy it as a Preview. Read `GELATO_PILOT_CHECK` in the Vercel build logs. This prints only sanitized quote results or a generic error. Clear the opt-in after the check; if not set, the script makes no request. A pass with Gelato's sample art verifies the blank and API connection, not the original ShirtNerdXL design.
