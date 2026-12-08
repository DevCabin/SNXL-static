// Only sign a versioned, placement-approved file from the shop's private Blob store.
// The browser, order record, and Stripe event cannot supply a URL or pathname.
export async function resolveLegonautArtwork(env,{sdk,now=Date.now()}={}){
  const designId=env.SNXL_LEGONAUT_GELATO_DESIGN_ID?.trim();
  if (designId) {
    if(!/^[a-z0-9_-]{8,100}$/i.test(designId)) throw new Error('Invalid approved Gelato design ID.');
    return {designId};
  }
  const pathname=env.SNXL_LEGONAUT_ARTWORK_PATH?.trim();
  const hostname=env.SNXL_ARTWORK_BLOB_HOST?.trim();
  if(!pathname || !/^print\/legonaut\/[a-z0-9-]+-[a-f0-9]{12,64}\.(png|pdf)$/i.test(pathname) ||
     !hostname || !/^[a-z0-9-]+\.private\.blob\.vercel-storage\.com$/i.test(hostname)){
    throw new Error('Approved Legonaut print artwork is not configured.');
  }
  const blob=sdk ?? await import('@vercel/blob');
  const validUntil=now+24*60*60*1000;
  const token=await blob.issueSignedToken({pathname,operations:['get'],access:'private',validUntil});
  const signed=await blob.presignUrl(token,{pathname,operation:'get',access:'private',validUntil});
  const url=new URL(signed.presignedUrl);
  if(url.protocol!=='https:' || url.hostname!==hostname || url.pathname!=='/'+pathname ||
     url.username || url.password || !url.search || url.hash){
    throw new Error('Rejected unexpected artwork link.');
  }
  return {artworkUrl:url.href};
}
