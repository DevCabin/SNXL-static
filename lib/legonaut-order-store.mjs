// Server-only order ledger. The atomic Redis SET NX spans concurrent Vercel requests.
export function createLegonautOrderStore({url,token,mode,fetcher=fetch}) {
  const root = new URL(url);
  if (root.protocol !== 'https:' || root.username || root.password || root.search || root.hash ||
      !root.hostname.endsWith('.upstash.io') || !['live','test'].includes(mode) || !token) {
    throw new Error('Invalid private order ledger configuration.');
  }
  const prefix = 'snxl:legonaut:v1:' + mode + ':';
  async function command(args) {
    const response=await fetcher(root.href,{
      method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000),
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify(args),
    });
    if (!response.ok) throw new Error('Private order ledger unavailable.');
    const json=await response.json();
    if (json?.error || !Object.hasOwn(json??{},'result')) throw new Error('Private order ledger response rejected.');
    return json.result;
  }
  function key(kind,id) {
    if (typeof id !== 'string' || !/^snxl-[A-Za-z0-9-]{8,80}$/.test(id)) throw new Error('Invalid order reference.');
    return prefix+kind+':'+id;
  }
  return {
    async savePending(data) {
      return await command(['SET',key('pending',data.orderId),JSON.stringify(data),'NX','EX',86400*7]) === 'OK';
    },
    async findPending(id) {
      const raw=await command(['GET',key('pending',id)]);
      return raw===null ? null : JSON.parse(raw);
    },
    async claim(id,eventId) {
      // Deliberately no TTL: an uncertain Gelato response must not reopen fulfillment.
      // This permanent marker contains no customer information.
      return await command(['SET',key('claim',id),JSON.stringify({eventId,at:new Date().toISOString()}),'NX']) === 'OK';
    },
    async finish(id,result) {
      // Persist only status and the Gelato ID. The claim remains as the duplicate guard.
      if (await command(['SET',key('result',id),JSON.stringify(result)]) !== 'OK') throw new Error('Could not record fulfillment status.');
    },
  };
}
