import test from 'node:test';
import assert from 'node:assert/strict';
import { triviaMode, contestEntryEnabled, validRoundId } from '../lib/trivia/mode.ts';
import { readBoundedJson } from '../lib/trivia/request.ts';
const preview={VERCEL_ENV:'preview'}, production={VERCEL_ENV:'production'};
const auth={...production,SNXL_TRIVIA_AUTH_ENABLED:'1'}, live={...auth,SNXL_TRIVIA_CONTEST_ENABLED:'1'};
const suffix='00000000-0000-4000-8000-000000000001';
test('production gates fail closed, preview and official round IDs cannot cross',()=>{
  assert.equal(triviaMode(preview),'preview');assert.equal(contestEntryEnabled(preview),true);
  assert.equal(triviaMode(production),'disabled');assert.equal(contestEntryEnabled(production),false);
  assert.equal(contestEntryEnabled({...production,SNXL_TRIVIA_CONTEST_ENABLED:'1'}),false);
  assert.equal(triviaMode(auth),'production');assert.equal(contestEntryEnabled(auth),false);
  assert.equal(contestEntryEnabled(live),true);
  assert.equal(validRoundId('private-preview-001','production'),false);
  assert.equal(validRoundId('preview-'+suffix,'production'),false);
  assert.equal(validRoundId('contest-'+suffix,'preview'),false);
  assert.equal(validRoundId('contest-'+suffix,'production'),true);
  assert.equal(validRoundId('contest-'.padEnd(44,'-'),'production'),false);
});
test('JSON reader rejects oversized and malformed input',async()=>{
  const req = data => new Request('https://example.test/api',{method:'POST',body:data});
  assert.deepEqual(await readBoundedJson(req('{"action":"start"}'),1024),{action:'start'});
  await assert.rejects(readBoundedJson(req('{not json'),1024));
  await assert.rejects(readBoundedJson(req(' '.repeat(1025)),1024));
  await assert.rejects(readBoundedJson(req('é'.repeat(513)),1024));
});
