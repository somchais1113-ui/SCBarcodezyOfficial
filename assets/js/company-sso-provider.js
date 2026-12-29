import {createCompanyGateway} from './company-gateway-client.js?v=sheet-view01';
import {COMPANY_SSO_PILOT_URL} from './company-sso-config.js';
// Only the scoped gateway session is held in Barcodezy memory. No Google ID/access token is received.
export function createSsoProvider({onData,onStatus,onPermission}){
 let client=null,session="",expires=0,epoch=0,timer=null,revision=0,previousItems=[],viewAllowed=false;
 function clear(message){epoch++;session="";expires=0;previousItems=[];viewAllowed=false;clearInterval(timer);timer=null;client?.close();client=null;onData(null);onPermission(false);onStatus(message);}
 const active=()=>!!session&&Date.now()<expires;
 function verify(data){
  if(!data||!Array.isArray(data.catalog?.rows)||!Number.isSafeInteger(data.catalog.items)||!Number.isSafeInteger(data.catalog.ean)||!Number.isFinite(data.expiresAt)||data.expiresAt<=Date.now())throw Error("Invalid gateway catalog");
  const c=data.catalog,items=new Set(),eans=new Set(),keys=new Set();
  if(c.rows.length<c.items||c.rows.length>50000||c.items<1||c.ean<1||!c.masterRevision||!Number.isFinite(Date.parse(c.sourceCheckedAt)))throw Error("Invalid gateway catalog");
  for(const r of c.rows){
   const k=r.item+"|"+r.ean;if(!/^\d{6}$/.test(r.item)||!window.SCBDIRECTCore.valid(r.ean,13)||keys.has(k)||!r.levels)throw Error("Invalid Master row");
   keys.add(k);items.add(r.item);eans.add(r.ean);
   for(let n=1;n<=4;n++){const lv=r.levels[n];if(lv?.gtin&&(!window.SCBDIRECTCore.valid(lv.gtin,14)||!/^[1-9]\d*$/.test(lv.qty)||r.blocked))throw Error("Invalid GTIN/QTY");}
  }
  if(items.size!==c.items||eans.size!==c.ean||previousItems.some(x=>!items.has(x)))throw Error("Item reconciliation failed");
  previousItems=[...items];expires=data.expiresAt;viewAllowed=data.canViewSheets===true&&data.canManage===true;onPermission(data.canManage===true,viewAllowed);
  onData({...c,checkedAt:new Date().toISOString(),revision:++revision,expiresAt:expires});onStatus(c.items+" สินค้า · "+c.ean+" EAN · Master "+c.masterRevision+" · ตรวจต้นทาง "+new Date(c.sourceCheckedAt).toLocaleString("th-TH",{timeZone:"Asia/Bangkok"}));
 }
 async function connect(ticket){
  clear("กำลังตรวจ Single Login และ Permission…");const e=epoch;
  try{
   if(!COMPANY_SSO_PILOT_URL||!(/^[a-f0-9]{64}$/.test(ticket)))throw Error("Company gateway unavailable");
   client=createCompanyGateway({bridgeUrl:COMPANY_SSO_PILOT_URL});
   const data=await client.request("catalog.redeem",{ticket});if(e!==epoch)return;
   if(!/^[a-f0-9]{64}$/.test(data.session||""))throw Error("Invalid company session");
   session=data.session;verify(data);timer=setInterval(()=>active()?refresh():clear("หมดอายุ Single Login โปรดเข้าสู่ DHAS DESIGNPRO ใหม่"),300000);
  }catch(e2){if(e===epoch)clear("ไม่สามารถเข้าถึง Master: "+(e2.code||e2.message));}
 }
 let busy=false;
 async function refresh(){if(busy)return;if(!active()){clear("หมดอายุ Single Login โปรดเข้าสู่ DHAS DESIGNPRO ใหม่");return;}const e=epoch;busy=true;try{const data=await client.request("catalog.refresh",{session});if(e===epoch)verify(data);}catch(e2){if(e===epoch)clear("ระงับ Master: "+(e2.code||e2.message));}finally{busy=false;}}
 async function signOut(){const old=client,key=session;session="";expires=0;viewAllowed=false;epoch++;onData(null);onPermission(false);onStatus("ออกจากระบบบริษัทแล้ว");clearInterval(timer);timer=null;client=null;previousItems=[];if(old){try{if(key)await old.request("auth.logout",{session:key});}catch{}finally{old.close();}}}
 async function readSheet(action,options){
  if(!active()||!viewAllowed||!["sheets.list","sheets.page"].includes(action))throw Error("Owner permission required");
  const e=epoch;try{const data=await client.request(action,{...options,session});if(e!==epoch||!active()||!viewAllowed)throw Error("Owner session expired");return data;}
  catch(err){if(e===epoch&&["FORBIDDEN","SESSION_EXPIRED","COMPANY_SESSION_REQUIRED"].includes(err.code))clear("Owner permission required");throw err;}
 }
 return {connect,refresh,signOut,readSheet};
}
