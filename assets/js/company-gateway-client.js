/* Company-owned read-only bridge transport; URL must be pinned by release configuration. */
export const SSO_CHANNEL="barcodezy.company.sso.v1";
export function validCompanyBridgeUrl(raw){try{const u=new URL(raw);return u.protocol==="https:"&&u.hostname==="script.google.com"&&!u.search&&!u.hash&&!u.username&&!u.password&&!u.port&&/^\/(?:a\/macros\/dhas\.com|macros)\/s\/[A-Za-z0-9_-]{20,}\/(?:exec)$/.test(u.pathname);}catch{return false;}}
export function isGoogleBridgeOrigin(raw){try{const u=new URL(raw);return u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&u.pathname==="/"&&!u.search&&!u.hash&&(u.hostname==="script.google.com"||u.hostname==="script.googleusercontent.com"||/^[a-z0-9-]+-script\.googleusercontent\.com$/.test(u.hostname));}catch{return false;}}
export function createCompanyGateway({bridgeUrl,windowRef=window,documentRef=document,timeoutMs=18000}={}){
 if(!validCompanyBridgeUrl(bridgeUrl))throw Error("Company Single Login gateway not configured");
 const frame=documentRef.createElement("iframe");frame.hidden=true;frame.title="Company Single Login";frame.setAttribute("aria-hidden","true");frame.referrerPolicy="no-referrer";
 // DOMAIN-only Apps Script uses the existing company Google session. Never use a credentialless frame.
 let peer=null,origin="",closed=false,readyReject,readyResolve;
 const pending=new Map();
 function belongs(source){try{for(let i=0;i<8&&source;i++){if(source===frame.contentWindow)return true;const next=source.parent;if(next===source)return false;source=next;}}catch{}return false;}
 const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
 const readyTimer=setTimeout(()=>readyReject(Error("Company gateway unavailable — check Workspace sign-in")),timeoutMs);void ready.catch(()=>{});
 function listener(e){const m=e.data;if(closed||!belongs(e.source)||!isGoogleBridgeOrigin(e.origin)||m?.channel!==SSO_CHANNEL)return;
  if(m.type==="ready"&&!peer){peer=e.source;origin=e.origin;clearTimeout(readyTimer);readyResolve();return;}
  if(e.source!==peer||e.origin!==origin||m.type!=="response"||!pending.has(m.id))return;
  const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);
  if(m.result?.ok===true)p.resolve(m.result.data);else{const err=Error("Company gateway denied or unavailable");err.code=m.result?.error?.code||"SERVICE_ERROR";p.reject(err);}
 }
 windowRef.addEventListener("message",listener);frame.src=bridgeUrl;documentRef.body.append(frame);
 function id(){return Array.from(windowRef.crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");}
 return {
  async request(action,payload={}){
   if(closed)throw Error("Gateway closed");const field=({"auth.ticket":"idToken","catalog.redeem":"ticket","catalog.refresh":"session","auth.logout":"session","sheets.list":"session","sheets.page":"session"})[action],value=field&&payload[field];
   if(!field||typeof value!=="string"||!value||value.length>4096)throw Error("Invalid gateway request");
   const extra={};if(action==="sheets.list"||action==="sheets.page"){if(!["master","source"].includes(payload.book))throw Error("Invalid workbook");extra.book=payload.book;}
   if(action==="sheets.page"){for(const k of ["tabId","row","col"]){if(!Number.isSafeInteger(payload[k]))throw Error("Invalid sheet range");extra[k]=payload[k];}}
   await ready;if(closed)throw Error("Gateway closed");const requestId=id();
   return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(requestId);reject(Error("Company gateway timed out"));},timeoutMs);pending.set(requestId,{timer,resolve,reject});peer.postMessage({channel:SSO_CHANNEL,type:"request",id:requestId,action,[field]:value,...extra},origin);});
  },
  close(){if(closed)return;closed=true;clearTimeout(readyTimer);readyReject(Error("Gateway closed"));windowRef.removeEventListener("message",listener);pending.forEach(p=>{clearTimeout(p.timer);p.reject(Error("Gateway closed"));});pending.clear();frame.remove();}
 };
}
