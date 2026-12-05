// Opt-in diagnostics on one exact Preview commit; no calls during normal builds.
import { readFile } from 'node:fs/promises';
import { handlePilotQuote } from '../lib/gelato-quote.mjs';

const env = process.env;
if (env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'gelato-quote-pilot' &&
    env.GELATO_PILOT_SMOKE_SHA && env.GELATO_PILOT_SMOKE_SHA === env.VERCEL_GIT_COMMIT_SHA) {
  try {
    const catalog = JSON.parse(await readFile(new URL('../data/catalog.json', import.meta.url), 'utf8'));
    const request = new Request('https://preview.invalid/api/gelato/quote', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + (env.SNXL_QUOTE_TOKEN?.trim() ?? '') },
    });
    const response = await handlePilotQuote(request, { env: { ...env, NODE_ENV: 'production' }, catalog });
    const result = await response.json();
    // The handler returns only quote amounts and generic errors, never raw provider data.
    console.info('GELATO_PILOT_CHECK ' + JSON.stringify({ http: response.status, ...result }));
  } catch {
    console.info('GELATO_PILOT_CHECK {"error":"Unable to run the preview quote check."}');
  }
}
