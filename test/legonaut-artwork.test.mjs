import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveLegonautArtwork} from '../lib/legonaut-artwork.mjs';

const env={SNXL_LEGONAUT_ARTWORK_PATH:'print/legonaut/approved-a1a1a1a1a1a1.png',
  SNXL_ARTWORK_BLOB_HOST:'private-test.private.blob.vercel-storage.com'};
test('signs only a versioned private Legonaut path with GET-only access and a fresh expiration',async()=>{
  const calls=[];
  const sdk={issueSignedToken:async args=>{calls.push(args);return 'fake';},presignUrl:async(token,args)=>{
    assert.equal(token,'fake');calls.push(args);
    return {presignedUrl:'https://'+env.SNXL_ARTWORK_BLOB_HOST+'/'+args.pathname+'?signature=example'};
  }};
  const now=Date.now();
  const result=await resolveLegonautArtwork(env,{sdk,now});
  assert.equal(calls[0].access,'private');
  assert.deepEqual(calls[0].operations,['get']);
  assert.equal(calls[1].operation,'get');
  assert.equal(calls[1].pathname,env.SNXL_LEGONAUT_ARTWORK_PATH);
  assert.equal(calls[1].validUntil,now+86400000);
  assert.match(result.artworkUrl,/signature=example/);
});
test('fails closed for a different host or a bare private URL',async()=>{
  const issueSignedToken=async()=> 'fake';
  for(const target of [
    'https://other.private.blob.vercel-storage.com/'+env.SNXL_LEGONAUT_ARTWORK_PATH+'?signature=x',
    'https://'+env.SNXL_ARTWORK_BLOB_HOST+'/'+env.SNXL_LEGONAUT_ARTWORK_PATH]){
      await assert.rejects(resolveLegonautArtwork(env,{sdk:{issueSignedToken,presignUrl:async()=>({presignedUrl:target})}}),/unexpected artwork/);
  }
});
test('can use the configured approved Gelato design instead of a URL',async()=>{
  assert.deepEqual(await resolveLegonautArtwork({SNXL_LEGONAUT_GELATO_DESIGN_ID:'gelato-example-id'}),{designId:'gelato-example-id'});
});
