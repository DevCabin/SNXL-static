import { randomUUID, timingSafeEqual } from 'node:crypto';

const QUOTE_URL = 'https://order.gelatoapis.com/v4/orders:quote';
const headers = { 'Cache-Control': 'private, no-store' };
const reply = (status, body) => Response.json(body, { status, headers });
// Quote-only fixture. No real customer data is accepted by this route.
const testRecipient = {
  country: 'US', firstName: 'Sandbox', lastName: 'Tester',
  addressLine1: '123 Example Street', city: 'Austin', state: 'TX', postCode: '78701',
  email: 'quote-test@example.com',
};

const stockholmTestRecipient = {
  country: 'SE', firstName: 'Sandbox', lastName: 'Tester',
  addressLine1: 'Drottninggatan 1', city: 'Stockholm', postCode: '11151',
  email: 'quote-test@example.com',
};

// Build-only configuration, never taken from a visitor's HTTP request.
function stockholmSandboxRecipient(address) {
  if (address === undefined) return stockholmTestRecipient;
  if (!record(address)) return null;
  const street = typeof address.street === 'string' && address.street.trim();
  const city = typeof address.city === 'string' && address.city.trim();
  const postal = typeof address.postal === 'string' && address.postal.trim().replace(/ /g, '');
  if (!street || street.length > 100 || !city || city.length > 60 || !/^\d{5}$/.test(postal)) return null;
  return { ...stockholmTestRecipient, addressLine1: street, city, postCode: postal };
}

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isHttpsArtwork = value => {
  try {
    const url = new URL(value);
    return typeof value === 'string' && url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
};

export function parsePilotVariant(raw, catalog) {
  let value;
  try { value = JSON.parse(raw ?? 'null'); } catch { return null; }
  if (!record(value)) return null;
  const { handle, size, color, productUid, artworkUrl } = value;
  if (typeof handle !== 'string' || !catalog.products.some(p => p.handle === handle) ||
      !catalog.supportedSizes.includes(size) ||
      typeof color !== 'string' || !color.trim() || color.length > 60 ||
      typeof productUid !== 'string' || !/^apparel_[a-z0-9_-]{1,245}$/i.test(productUid) ||
      !isHttpsArtwork(artworkUrl)) return null;
  return { handle, size, color, productUid, artworkUrl };
}

function authorized(header, secret) {
  const given = Buffer.from(header ?? '');
  const expected = Buffer.from('Bearer ' + secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function sanitizeQuotes(data, uid) {
  if (!record(data) || !Array.isArray(data.quotes)) return null;
  const validPrice = entry => record(entry) && Number.isFinite(entry.price) && entry.price >= 0 && typeof entry.currency === 'string' && /^[A-Z]{3}$/.test(entry.currency);
  return data.quotes.flatMap(quote => {
    if (!record(quote) || !Array.isArray(quote.products) || !Array.isArray(quote.shipmentMethods)) return [];
    const product = quote.products.find(p => validPrice(p) && p.productUid === uid && p.itemReferenceId === 'pilot-tee' && p.quantity === 1);
    if (!product) return [];
    const shipping = quote.shipmentMethods.filter(m => validPrice(m) && typeof m.name === 'string' && m.name.length <= 120)
      .map(m => ({ name: m.name, price: m.price, currency: m.currency,
        minDeliveryDays: Number.isInteger(m.minDeliveryDays) && m.minDeliveryDays >= 0 ? m.minDeliveryDays : null,
        maxDeliveryDays: Number.isInteger(m.maxDeliveryDays) && m.maxDeliveryDays >= 0 ? m.maxDeliveryDays : null }));
    return [{ productPrice: product.price, currency: product.currency, shipping }];
  });
}

// Dependencies are explicit so the exact route behavior can be tested without Gelato credentials.
export async function handlePilotQuote(request, { env, catalog, fetcher = fetch, destination = 'austin', swedenQuoteAddress }) {
  const secret = env.SNXL_QUOTE_TOKEN?.trim();
  const apiKey = env.GELATO_SANDBOX_API_KEY?.trim();
  if (env.VERCEL_ENV === 'production' ||
      (env.NODE_ENV === 'production' && env.VERCEL_ENV !== 'preview') ||
      env.VERCEL_TARGET_ENV === 'production' || env.GELATO_PILOT_ENABLED !== '1' ||
      !secret || secret.length < 32 || !apiKey) {
    return reply(404, { error: 'Quote pilot unavailable.' });
  }
  if (!authorized(request.headers.get('authorization'), secret)) return reply(404, { error: 'Quote pilot unavailable.' });
  const variant = parsePilotVariant(env.GELATO_PILOT_VARIANT, catalog);
  if (!variant) return reply(503, { error: 'A verified pilot variant and its print-ready artwork must be configured.' });

  const recipient = destination === 'stockholm' ? stockholmSandboxRecipient(swedenQuoteAddress) :
    destination === 'austin' ? testRecipient : null;
  if (!recipient) return reply(503, { error: 'Unsupported sandbox destination.' });
  const requestId = randomUUID();
  const payload = {
    orderReferenceId: 'snxl-quote-' + requestId,
    customerReferenceId: 'snxl-sandbox',
    currency: 'USD',
    allowMultipleQuotes: false,
    recipient,
    products: [{ itemReferenceId: 'pilot-tee', productUid: variant.productUid, quantity: 1,
      files: [{ type: 'default', url: variant.artworkUrl }] }],
  };

  let quotes;
  try {
    const response = await fetcher(QUOTE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-KEY': apiKey },
      body: JSON.stringify(payload),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return reply(502, { error: 'Gelato did not return a quote.', gelatoStatus: response.status });
    quotes = sanitizeQuotes(await response.json(), variant.productUid);
  } catch { return reply(502, { error: 'Could not read a Gelato quote.' }); }
  if (!quotes?.length || !quotes.some(q => q.shipping.length)) {
    return reply(502, { error: 'Gelato did not return product pricing and an available shipping method for this pilot.' });
  }
  const { handle, size, color } = variant;
  return reply(200, { mode: 'sandbox-quote-only', variant: { handle, size, color }, quantity: 1, quotes });
}
