# Legonaut checkout candidate: not live

The product page shows checkout only for Legonaut and only when server-side launch gates are set. Every other listing keeps its request form. This branch does not open public payments.

## Follow the purchase from start to finish

1. The product screen requests a genuine address and an allowed size. The API accepts a bounded request from the storefront origin, validates the destination, and uses the server catalog for the USD prices.
2. Gelato quotes the exact shirt and address. The server selects the cheapest eligible delivery method, excluding pickup. Checkout attaches the saved shipping address but does not let the buyer replace it in Stripe; to change it, the buyer starts over and gets a new quote.
3. Stripe shows merchandise, shipping and tax before paying. The server saves the Stripe session ID and the quote in a private order ledger before returning the payment link.
4. The webhook verifies Stripe’s signature. A thin event triggers a read of that exact Checkout Session. The code matches the customer, amounts, successful tax calculation, order and eligible product before it claims and submits any live order.
5. The order claim persists even when the Gelato response is ambiguous. Production needs an alert and a reliable reconciliation procedure before enablement. Browser success URLs are not evidence of payment.

## Release checklist

- Confirm sales tax permit and active Stripe registrations for the initial sales area. Stripe Tax must be active and tested against a matching shipping address. Do not set the release flag just because test checkout works.
- Verify Stripe live and test Checkout Sessions and Customer permissions. Prove the saved-address checkout route against actual sandbox responses, then a signed notification and the private test ledger. Make sure shipping and the exact customer address survive checkout as expected.
- Provision private Redis, with separate test and live data. Add checkout abuse controls, operator visibility, reconciliation and refund handling. Confirm long-running payments cannot outlast the pending record.
- Connect the exact 7½-inch approved file through durable private delivery, not the temporary proof link. Finish the shipping, privacy and returns copy for the initial geography. Verify no real Gelato writes in the test path, duplicate protection, and the off switch.
- Test the production alias and a legitimate no-charge or sandbox checkout before considering the live flags. Never submit an actual sample order just to check the integration.
