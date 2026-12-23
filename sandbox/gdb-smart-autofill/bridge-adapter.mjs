// Live mode is only available on the localhost bridge, never in offline/public preview.
export function isLocalBridge(location=globalThis.location){
  return location?.protocol==='http:'&&location?.hostname==='127.0.0.1'&&/^\d+$/.test(location.port);
}
export function createBridgeAdapter(fetchImpl=fetch){
  let metrics=null;
  const request=async(path,body)=>{
    if(!isLocalBridge())throw new Error('LOCAL_BRIDGE_REQUIRED');
    const res=await fetchImpl('/api/gdb/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-SC-GDB-Client':'local-workbench'},body:JSON.stringify(body),cache:'no-store'});
    const data=await res.json();
    if(!res.ok)throw new Error(typeof data?.error==='string'?data.error:'LOOKUP_FAILED');
    return data;
  };
  return {
    kind:'gdb-read-only',
    get metrics(){return metrics;},
    async check(){return request('check',{});},
    async lookupMany(codes){metrics=null;const res=await request('lookup',{codes});metrics=res.metrics;return res.results;}
  };
}
