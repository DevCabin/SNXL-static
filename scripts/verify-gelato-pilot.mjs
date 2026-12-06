// Opt-in diagnostics on one exact Preview commit; no calls during normal builds.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { handlePilotQuote } from '../lib/gelato-quote.mjs';

const env = process.env;
if (env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'gelato-quote-pilot' &&
    env.GELATO_PILOT_SMOKE_SHA && env.GELATO_PILOT_SMOKE_SHA === env.VERCEL_GIT_COMMIT_SHA) {
  try {
    const catalog = JSON.parse(await readFile(new URL('../data/catalog.json', import.meta.url), 'utf8'));
    const configured = JSON.parse(env.GELATO_PILOT_VARIANT ?? 'null');
    let artworkVerified = false;
    if (configured?.artworkSha256 !== undefined) {
      const { artworkUrl, artworkSha256 } = configured;
      const artwork = new URL(artworkUrl);
      if (!/^[0-9a-f]{64}$/.test(artworkSha256) || artwork.protocol !== 'https:' ||
          !artwork.hostname.endsWith('.private.blob.vercel-storage.com') ||
          artwork.username || artwork.password) throw new Error('Invalid private artwork configuration');
      const file = await fetch(artwork, { signal: AbortSignal.timeout(12000), redirect: 'error', cache: 'no-store' });
      if (!file.ok || file.headers.get('content-type')?.split(';')[0] !== 'image/png') throw new Error('Private PNG unavailable');
      const hash = createHash('sha256');
      let total = 0;
      for await (const chunk of file.body) {
        total += chunk.byteLength;
        if (total > 8 * 1024 * 1024) throw new Error('Artwork too large');
        hash.update(chunk);
      }
      if (hash.digest('hex') !== artworkSha256) throw new Error('Artwork bytes did not match');
      artworkVerified = true;
    }
    const request = new Request('https://preview.invalid/api/gelato/quote', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + (env.SNXL_QUOTE_TOKEN?.trim() ?? '') },
    });
    const destination = configured?.destination ?? 'austin';
    const response = await handlePilotQuote(request, { env: { ...env, NODE_ENV: 'production' }, catalog, destination });
    const result = await response.json();
    // The handler returns only quote amounts and generic errors, never raw provider data.
    console.info('GELATO_PILOT_CHECK ' + JSON.stringify({ http: response.status, destination, artworkVerified, ...result }));
  } catch {
    console.info('GELATO_PILOT_CHECK {"error":"Unable to run the preview quote check."}');
  }
}
