/** Stream bounded UTF-8 JSON from a same-origin request. */
export async function readBoundedJson(req: Request, maxBytes: number): Promise<unknown> {
  const declared = req.headers.get('content-length');
  if (declared && (!/^\d+$/.test(declared) || Number(declared)>maxBytes)) throw new Error('Request too large.');
  if (!req.body) throw new Error('Missing request body.');
  const reader=req.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let bytes=0, text='';
  try {
    while(true) {
      const {done,value}=await reader.read();
      if(done)break;
      bytes+=value.byteLength;
      if(bytes>maxBytes) { await reader.cancel(); throw new Error('Request too large.'); }
      text+=decoder.decode(value,{stream:true});
    }
    text+=decoder.decode();
    return JSON.parse(text);
  } finally { reader.releaseLock(); }
}
