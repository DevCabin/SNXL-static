import test from 'node:test';
import assert from 'node:assert/strict';
import { handlePilotQuote, parsePilotVariant } from '../lib/gelato-quote.mjs';

const uid = 'apparel_verified_fixture';
const catalog = { products: [{ handle: 'pilot-design' }], supportedSizes: ['XL'] };
const variant = { handle: 'pilot-design', size: 'XL', color: 'Black', productUid: uid, artworkUrl: 'https://example.com/approved-art.png' };
const env = {
  NODE_ENV: 'production', VERCEL_ENV: 'preview', GELATO_PILOT_ENABLED: '1',
  SNXL_QUOTE_TOKEN: 'q'.repeat(40), GELATO_SANDBOX_API_KEY: 'sandbox-test-fixture',
  GELATO_PILOT_VARIANT: JSON.stringify(variant),
};
const request = (token=env.SNXL_QUOTE_TOKEN) => new Request('https://snxl-preview.example/api/gelato/quote', {
  method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify({
    productUid: 'apparel_not_verified', recipient: { email: 'not-sent@example.com' }, quantity: 50,
  }),
});
const upstream = { quotes: [{
  products: [{ itemReferenceId: 'pilot-tee', productUid: uid, quantity: 1, price: 12, currency: 'USD' }],
  shipmentMethods: [{ name: 'Standard', price: 4, currency: 'USD', minDeliveryDays: 4, maxDeliveryDays: 7 }],
}] };

test('production, wrong token and missing configuration cannot reach Gelato', async () => {
  const fetcher = async () => assert.fail('Gelato must not be contacted');
  for (const [config, req, status] of [
    [{ ...env, VERCEL_ENV: 'production' }, request(), 404],
    [{ ...env, VERCEL_TARGET_ENV: 'production' }, request(), 404],
    [{ ...env, VERCEL_ENV: undefined }, request(), 404],
    [env, request('wrong'), 404],
    [{ ...env, GELATO_SANDBOX_API_KEY: undefined }, request(), 404],
    [{ ...env, GELATO_PILOT_ENABLED: '0' }, request(), 404],
    [{ ...env, GELATO_PILOT_VARIANT: undefined }, request(), 503],
  ]) {
    assert.equal((await handlePilotQuote(req, { env: config, catalog, fetcher })).status, status);
  }
});

test('catalog checking does not treat exported Gelato UUIDs, guessed combinations, or HTTP artwork as verified', () => {
  for (const value of [
    { ...variant, productUid: '647f2ad5-dc3d-4110-b503-a20d93e71810' },
    { ...variant, handle: 'not-in-store' },
    { ...variant, size: 'S' },
    { ...variant, artworkUrl: 'http://example.com/file.png' },
  ]) assert.equal(parsePilotVariant(JSON.stringify(value), catalog), null);
});

test('the authorized pilot sends only a fixed variant to the quote endpoint and exposes only prices and ETA', async () => {
  let called = 0;
  const fetcher = async (url, options) => {
    called++;
    assert.equal(url, 'https://order.gelatoapis.com/v4/orders:quote');
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers['X-API-KEY'], env.GELATO_SANDBOX_API_KEY);
    const body = JSON.parse(options.body);
    assert.deepEqual(body.products, [{ itemReferenceId: 'pilot-tee', productUid: uid, quantity: 1,
      files: [{ type: 'default', url: variant.artworkUrl }] }]);
    assert.equal(body.recipient.email, 'quote-test@example.com');
    assert.match(body.orderReferenceId, /^snxl-quote-/);
    return Response.json(upstream);
  };
  const response = await handlePilotQuote(request(), { env, catalog, fetcher });
  assert.equal(called, 1);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.deepEqual(await response.json(), { mode: 'sandbox-quote-only', variant: { handle: 'pilot-design', size: 'XL', color: 'Black' },
    quantity: 1, quotes: [{ productPrice: 12, currency: 'USD', shipping: [{ name: 'Standard', price: 4, currency: 'USD', minDeliveryDays: 4, maxDeliveryDays: 7 }] }] });
});

test('vendor failures and unmatched or empty quotes do not expose provider response bodies', async () => {
  for (const response of [new Response('private details', { status: 401 }), Response.json({ quotes: [] }),
    Response.json({ quotes: [{ ...upstream.quotes[0], products: [] }] })]) {
    const result = await handlePilotQuote(request(), { env, catalog, fetcher: async () => response });
    assert.equal(result.status, 502);
    assert.doesNotMatch(await result.text(), /private details/);
  }
});

test('the owner-only quote check can use a fixed Stockholm test destination', async () => {
  const fetcher = async (url, options) => {
    assert.equal(url, 'https://order.gelatoapis.com/v4/orders:quote');
    const { recipient, currency } = JSON.parse(options.body);
    assert.deepEqual(recipient, { country: 'SE', firstName: 'Sandbox', lastName: 'Tester',
      addressLine1: 'Drottninggatan 1', city: 'Stockholm', postCode: '11151', email: 'quote-test@example.com' });
    assert.equal(currency, 'USD');
    return Response.json(upstream);
  };
  assert.equal((await handlePilotQuote(request(), { env, catalog, fetcher, destination: 'stockholm' })).status, 200);
  assert.equal((await handlePilotQuote(request(), { env, catalog, destination: 'unlisted',
    fetcher: async () => assert.fail('Unexpected network request') })).status, 503);
});

test('only a server-configured Swedish test address can override the sandbox fixture', async () => {
  const check = async (url, options) => {
    const { recipient } = JSON.parse(options.body);
    assert.deepEqual(recipient, { country: 'SE', firstName: 'Sandbox', lastName: 'Tester',
      addressLine1: 'Example Street 12', city: 'Example City', postCode: '12345', email: 'quote-test@example.com' });
    return Response.json(upstream);
  };
  const swedenQuoteAddress = { street: 'Example Street 12', city: 'Example City', postal: '123 45' };
  const opts = { env, catalog, destination: 'stockholm', swedenQuoteAddress, fetcher: check };
  assert.equal((await handlePilotQuote(request(), opts)).status, 200);
  assert.equal((await handlePilotQuote(request(), { ...opts, swedenQuoteAddress: {...swedenQuoteAddress, postal:'bad'},
    fetcher: async () => assert.fail('Invalid address must not be sent') })).status, 503);
});
