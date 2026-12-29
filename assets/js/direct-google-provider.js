/* Browser-only OAuth and Google Sheets. Credentials, catalog data and refresh tokens never persist or enter the server. The launcher may remember only non-secret setup identifiers, on explicit device opt-in after verified login. */
(function(root){
"use strict";
const CORE=root.SCBDIRECTCore,scope="openid email https://www.googleapis.com/auth/spreadsheets.readonly";
let config=null,token=null,expires=0,epoch=0,busy=false,timer=null,revision=0,previousItems=[],onData=()=>{},onStatus=()=>{};
const clear=(message)=>{epoch++;token=null;expires=0;busy=false;previousItems=[];clearInterval(timer);timer=null;onData(null);onStatus(message);};
const sessionValid=()=>token&&Date.now()<expires;
async function googleGet(url,current){
 if(!sessionValid()||epoch!==current)throw Error("หมดอายุสิทธิ์ Google");
 const result=await fetch(url,{headers:{Authorization:"Bearer "+token},cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",redirect:"error"});
 if(epoch!==current)throw Error("คำขอถูกยกเลิก");
 if(!result.ok)throw Error("Google API: HTTP "+result.status);
 return result.json();
}
async function refresh(){
 if(busy)return;if(!sessionValid()){clear("หมดอายุการเข้าถึง โปรดเข้าสู่ระบบใหม่");return;}
 busy=true;const current=epoch,c=config;
 try{
  onStatus("กำลังตรวจข้อมูลจาก Google Sheets…");
  const user=await googleGet("https://openidconnect.googleapis.com/v1/userinfo",current);
  if(user.email_verified!==true||String(user.email).toLowerCase()!==c.ownerEmail)throw Error("บัญชีไม่ตรงกับเจ้าของที่อนุญาต");
  const base="https://sheets.googleapis.com/v4/spreadsheets/"+encodeURIComponent(c.sourceId);
  if(c.format==="master-v1"){
   const p=new URLSearchParams({majorDimension:"ROWS",valueRenderOption:"FORMATTED_VALUE"});
   p.append("ranges","'SYNC_LOG'!A1:N");p.append("ranges","'PRODUCT_MASTER'!A1:X1");
   const info=await googleGet(base+"/values:batchGet?"+p,current);
   const ptr=CORE.masterPointer(info.valueRanges?.[0]?.values||[],info.valueRanges?.[1]?.values||[],{minItems:c.minItems});
   const args=new URLSearchParams({majorDimension:"ROWS",valueRenderOption:"FORMATTED_VALUE"});
   args.append("ranges","'PRODUCT_MASTER'!A"+ptr.first+":X"+ptr.last);
   const data=await googleGet(base+"/values:batchGet?"+args,current),raw=CORE.masterValues(data.valueRanges?.[0]?.values||[],ptr);
   const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(raw))));
   const actual=btoa(String.fromCharCode(...digest)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
   if(actual!==ptr.hash.replace(/=+$/,""))throw Error("Master hash ไม่ตรง — ระงับสร้าง Barcode");
   if(epoch!==current||!sessionValid())return;
   const result=CORE.masterBuild(raw,ptr);const newItems=new Set(result.itemList);if(previousItems.some(x=>!newItems.has(x)))throw Error("พบ Item หายไปจาก Revision ก่อนหน้า");
   previousItems=result.itemList;delete result.itemList;
   onData({...result,checkedAt:new Date().toISOString(),revision:++revision,expiresAt:expires});
   onStatus(result.items+" สินค้า · "+result.ean+" EAN · Master "+ptr.revision+" · ตรวจต้นทาง "+new Date(ptr.sourceCheckedAt).toLocaleString("th-TH",{timeZone:"Asia/Bangkok"}));
   return;
  }
  const meta=await googleGet(base+"?fields=sheets(properties(sheetId,title))",current);
  const available=new Map((meta.sheets||[]).map(x=>[x.properties.sheetId,x.properties.title]));
  const groups=await Promise.all(c.tabs.map(async t=>{
   if(!available.has(t.id))throw Error("ไม่พบแท็บที่กำหนด");
   const params=new URLSearchParams({majorDimension:"COLUMNS",valueRenderOption:"FORMATTED_VALUE"});
   for(const s of CORE.ranges(t,available.get(t.id)))params.append("ranges",s);
   const data=await googleGet(base+"/values:batchGet?"+params,current);
   return{fields:t.fields,columns:(data.valueRanges||[]).map(x=>(x.values||[[]])[0])};
  }));
  if(epoch!==current||!sessionValid())return;
  const data=CORE.build(groups,{minItems:c.minItems,previousItems});previousItems=data.itemList;delete data.itemList;
  const now=new Date().toISOString();onData({...data,checkedAt:now,revision:++revision,expiresAt:expires});
  onStatus(data.items+" สินค้า · "+data.ean+" EAN · "+data.tabs+" แหล่งข้อมูล");
 }catch(e){if(epoch===current){onData(null);onStatus("หยุดการใช้งาน: "+e.message);if(/HTTP 401|HTTP 403|บัญชีไม่ตรง/.test(e.message))clear("บัญชีหรือสิทธิ์ถูกปฏิเสธ โปรดตรวจสอบ");}}
 finally{if(epoch===current)busy=false;}
}
let gisReady=null;
function loadGIS(){if(root.google?.accounts?.oauth2)return Promise.resolve();if(!gisReady)gisReady=new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;s.onload=resolve;s.onerror=()=>{gisReady=null;reject(Error("โหลด Google OAuth ไม่สำเร็จ"));};document.head.append(s);});return gisReady;}
async function prepare(input,callbacks){clear("เตรียม Google OAuth…");config=CORE.config(input);onData=callbacks.onData;onStatus=callbacks.onStatus;await loadGIS();onStatus("พร้อมเข้าสู่ระบบบริษัท");}
function signIn(){
 if(!config||!root.google?.accounts?.oauth2){onStatus("ยังไม่มีการตั้งค่า OAuth ที่พร้อมใช้งาน");return;}
 clear("กรุณาเลือกบัญชีบริษัทที่อนุญาต");const c=config,current=epoch;
 const client=root.google.accounts.oauth2.initTokenClient({client_id:c.clientId,scope,include_granted_scopes:false,login_hint:c.ownerEmail,prompt:"select_account",
 callback(resp){if(epoch!==current)return;if(resp.error||!resp.access_token){clear("Google ไม่อนุญาตการเข้าถึง");return;}
 const granted=new Set(String(resp.scope||"").split(/\s+/));if(!granted.has("https://www.googleapis.com/auth/spreadsheets.readonly")||[...granted].some(s=>/spreadsheets$|drive/.test(s))){clear("สิทธิ์ไม่ตรงกับการอ่านอย่างเดียว");return;}
 token=resp.access_token;expires=Date.now()+Math.max(0,Number(resp.expires_in)||0)*1000-15000;
 if(!sessionValid()){clear("สิทธิ์หมดอายุ");return;}
 refresh();timer=setInterval(()=>{if(!sessionValid())clear("หมดอายุการเข้าถึง โปรดเข้าสู่ระบบใหม่");else refresh();},300000);
 },error_callback(){if(epoch===current)clear("ปิดหน้าต่าง Google หรือเชื่อมต่อไม่สำเร็จ");}});
 client.requestAccessToken();
}
function signOut(){const prior=token;clear("ออกจากระบบบริษัทแล้ว");if(prior&&root.google?.accounts?.oauth2)root.google.accounts.oauth2.revoke(prior,()=>{});}
root.SCBDirectGoogle={prepare,signIn,signOut,refresh};
})(window);
