/* Direct Workspace: synthetic preview or owner-authenticated Master. No company records in the repository. */
(function(){
"use strict";
const query=new URLSearchParams(location.search),mode=query.get("workspace"),company=mode==="direct-company-pilot",requestedBarcode=company&&query.get("open")==="barcode",requestedMode=query.get("mode")==="batch"?"batch":"single";if(mode!=="direct-preview"&&!company)return;
const hubBridge=company&&query.get("hub")==="sccustom",hubOrigins=new Set(["https://sccustom.vercel.app","https://somchais1113-ui.github.io"]);let hubPeer=null,hubNonce="",hubOrigin="",showMaster=()=>{},hubSignOut=()=>{},ssoTicket=()=>{},ssoDenied=()=>{},ssoCanManage=false,pendingMaster=false;const ssoMode=hubBridge&&query.get("auth")==="sso";
if(ssoMode&&location.origin==="https://barcodezyofficial-git-feat-company-sso-gate-0db495-somchai-work.vercel.app")hubOrigins.add("https://sccustom-git-feat-company-single-login-pilot-somchai-work.vercel.app");
function tellHub(){if(hubPeer&&hubOrigin&&hubNonce)hubPeer.postMessage({type:"SCB_HUB_STATUS",nonce:hubNonce,ready:!!catalog},hubOrigin);}
const tools={"barcode.html":"Barcode Generator","studio.html":"Template Studio","carton.html":"Carton Studio","sticker.html":"Sticker Studio"};
const frames=new Map(), panel=document.createElement("section"), head=document.createElement("header"), back=document.createElement("button"), status=document.createElement("span"), badge=document.createElement("div");
let active=null, selected=null, clickAt=0,lastFocus=null,catalog=null,pendingBarcode=requestedBarcode?requestedMode:null,showCompanyLogin=()=>{};
const style=document.createElement("style");style.textContent=`
#direct-preview-badge{margin:10px auto;padding:9px 16px;width:max-content;max-width:95vw;border-radius:999px;background:#fff4d8;color:#663d00;font:600 13px system-ui;text-align:center}
#direct-preview-panel{position:fixed;inset:0;z-index:2147483000;background:#fff;color:#20212b;display:flex;flex-direction:column}
#direct-preview-panel[hidden]{display:flex;visibility:hidden;pointer-events:none;z-index:-1} #direct-preview-panel header{display:flex;align-items:center;gap:12px;padding:10px 15px;background:#90182a;color:white;font:600 14px system-ui;min-height:48px}
#direct-preview-panel button{padding:8px 12px;border:0;border-radius:8px;background:white;color:#90182a;font:600 13px system-ui;cursor:pointer}
#direct-preview-panel .direct-status{margin-left:auto;text-align:right} .direct-preview-frame{position:fixed;width:100vw;height:calc(100vh - 48px);inset:48px 0 0;border:0;visibility:hidden;pointer-events:none;z-index:-1}
#direct-preview-panel .direct-preview-frame.current{position:relative;inset:auto;flex:1;width:100%;height:100%;visibility:visible;pointer-events:auto;z-index:0}
@media(max-width:550px){#direct-preview-panel header{gap:8px;flex-wrap:wrap}#direct-preview-panel .direct-status{font-size:11px}}`;
document.head.append(style);
badge.id="direct-preview-badge";badge.setAttribute("role","status");badge.textContent=company?"COMPANY DIRECT PILOT · กำลังเตรียมเครื่องมือ":"DIRECT WORKSPACE · TEST ONLY · กำลังเตรียมเครื่องมือ";
(document.querySelector("#production-workspace")||document.body).prepend(badge);
panel.id="direct-preview-panel";panel.hidden=true;panel.inert=true;panel.setAttribute("aria-label","Direct Workspace — test");
back.type="button";back.textContent="← กลับหน้าเครื่องมือ";status.className="direct-status";status.setAttribute("role","status");
head.append(back,status);panel.append(head);document.body.append(panel);
if(hubBridge)window.addEventListener("message",e=>{
 if(!hubOrigins.has(e.origin)||e.source!==window.opener||typeof e.data!=="object"||e.data===null||e.data.type!=="SCB_HUB_COMMAND"||!(/^[a-f0-9]{32}$/.test(e.data.nonce||"")))return;
 if(e.data.action==="hello"){hubPeer=e.source;hubOrigin=e.origin;hubNonce=e.data.nonce;tellHub();return;}
 if(e.source!==hubPeer||e.origin!==hubOrigin||e.data.nonce!==hubNonce)return;
 if(e.data.action==="master"){pendingMaster=true;pendingBarcode=null;if(!ssoMode||ssoCanManage){if(active)close();showMaster();}}
 else if(e.data.action==="barcode"){pendingMaster=false;open("barcode.html",e.data.mode==="batch"?"batch":"single");}
 else if(e.data.action==="signout")hubSignOut();
 else if(ssoMode&&e.data.action==="sso.ticket"&&/^[a-f0-9]{64}$/.test(e.data.ticket||""))ssoTicket(e.data.ticket);
 else if(ssoMode&&e.data.action==="sso.denied")ssoDenied(e.data.reason);
});
function updateBadge(){badge.textContent=(company?"COMPANY DIRECT PILOT · ":"DIRECT WORKSPACE · TEST ONLY · ")+"พร้อม "+[...frames.values()].filter(x=>x.ready).length+"/4 เครื่องมือ";}
function make(name){
 if(frames.has(name))return frames.get(name);
 const frame=document.createElement("iframe"),entry={frame,ready:false};frames.set(name,entry);
 frame.className="direct-preview-frame";frame.title=tools[name]+" — test";frame.loading="eager";frame.setAttribute("aria-hidden","true");frame.tabIndex=-1;frame.inert=true;
 frame.referrerPolicy="no-referrer";
 // Same-origin trusted repository assets, no live data in this preview. Generator bypasses Guest.
 if(name!=="barcode.html")frame.addEventListener("load",()=>{try{if(frame.contentDocument?.readyState==="complete"&&new URL(frame.contentWindow.location.href).pathname.endsWith(name)){entry.ready=true;settle(name);}}catch{}});
 frame.src=name+(name==="barcode.html"?"?workspace="+mode:"");panel.append(frame);
 updateBadge();return entry;
}
function settle(name){
 updateBadge();
 if(active!==name||!frames.get(name)?.ready)return;
 const e=frames.get(name);
 if(name==="barcode.html"){
  // Preserve selected Single / Batch mode when showing the preloaded engine.
  e.frame.contentWindow.setMode(selected==="batch"?"batch":"single");
 }
 const ms=Math.round(performance.now()-clickAt);
 panel.dataset.clickMs=String(ms);panel.dataset.ready="true";
 status.textContent=tools[name]+" · "+(company&&name==="barcode.html"&&!catalog?"รอยืนยันบัญชีบริษัท":"พร้อมใช้งาน "+ms+" ms")+(company?" · OWNER PILOT":" · TEST ONLY");
}
function open(name,mode){
 // Never open a blank company generator before a validated catalog arrives.
 if(company&&name==="barcode.html"&&!catalog){pendingBarcode=mode;showCompanyLogin();return;}
 lastFocus=document.activeElement;active=name;selected=mode;clickAt=performance.now();
 for(const [k,e] of frames)if(k!==name)park(e);
 const e=make(name);panel.hidden=false;panel.inert=false;panel.dataset.ready="false";panel.dataset.tool=name;panel.dataset.mode=mode;
 document.body.style.overflow="hidden";status.textContent=tools[name]+" · กำลังเตรียม…";
 e.frame.classList.add("current");e.frame.removeAttribute("aria-hidden");e.frame.tabIndex=0;e.frame.inert=false;
 if(e.ready)settle(name);back.focus();
}
function park(e){e.frame.classList.remove("current");e.frame.setAttribute("aria-hidden","true");e.frame.tabIndex=-1;e.frame.inert=true;
 // Do not reparent existing iframes: doing so reloads them. Visibility alone parks.
}
function close(){if(active){park(frames.get(active));active=null;}panel.hidden=true;panel.inert=true;document.body.style.overflow="";lastFocus?.focus();}
back.onclick=close;document.addEventListener("keydown",e=>{if(e.key==="Escape"&&active)close();});
function route(el){const a=el.closest?.("a[href]");if(!a||a.target==="_blank")return null;
 const u=new URL(a.href,location.href),name=u.pathname.split("/").pop();if(u.origin!==location.origin||!tools[name])return null;
 return {name,mode:u.searchParams.get("mode")==="batch"?"batch":"single"};
}
document.addEventListener("click",e=>{const r=route(e.target);if(!r||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();open(r.name,r.mode);},true);
document.addEventListener("pointerover",e=>{const r=route(e.target);if(r)make(r.name);},{passive:true});
document.addEventListener("focusin",e=>{const r=route(e.target);if(r)make(r.name);});
window.addEventListener("message",e=>{const f=frames.get("barcode.html");if(e.origin!==location.origin||e.source!==f?.frame.contentWindow||e.data?.type!==(company?"SCB_DIRECT_COMPANY_ENGINE_READY":"SCB_DIRECT_PREVIEW_READY"))return;f.ready=true;if(company)deliver();settle("barcode.html");});
function deliver(){const f=frames.get("barcode.html");if(f?.ready)f.frame.contentWindow.postMessage({type:"SCB_DIRECT_COMPANY_CATALOG",catalog},location.origin);if(active==="barcode.html")settle("barcode.html");}
make("barcode.html");
if(company){
 const masterToggle=document.createElement("button"),masterClose=document.createElement("button"),hubReturn=document.createElement("button");
 const block=document.createElement("details"),summary=document.createElement("summary"),loginHint=document.createElement("p"),formStatus=document.createElement("p"),input=document.createElement("textarea"),prepare=document.createElement("button"),enter=document.createElement("button"),leave=document.createElement("button"),refresh=document.createElement("button"),forget=document.createElement("button"),remember=document.createElement("input"),rememberLabel=document.createElement("label");
 block.open=true;block.id="direct-company-master";block.setAttribute("aria-label","Barcodezy Master");block.style.cssText=hubBridge?"position:fixed;left:12px;top:12px;bottom:12px;width:min(420px,calc(100vw - 24px));overflow:auto;z-index:2147482999;padding:20px;background:white;color:#17283e;border:1px solid #cfd8e3;border-radius:14px;box-shadow:0 15px 55px #17283e33":"max-width:760px;margin:12px auto;padding:12px;background:white;color:#17283e;border:1px solid #cfd8e3;border-radius:10px";
 masterToggle.type="button";masterToggle.textContent="☰ Barcodezy Master";masterToggle.style.cssText="display:block;margin:10px auto;padding:11px 16px;border:1px solid #962135;border-radius:8px;color:#902335;background:white;font-weight:700";masterToggle.setAttribute("aria-controls",block.id);
 masterClose.type="button";masterClose.textContent="ปิด Master";masterClose.style.cssText="margin:8px 0;padding:8px;border:1px solid #ccd;border-radius:8px;background:white;color:#17283e";
 hubReturn.type="button";hubReturn.textContent="กลับ DHAS Design Tools";hubReturn.style.cssText="margin:8px;padding:8px;border:1px solid #962135;border-radius:8px;background:white;color:#962135";hubReturn.hidden=!hubBridge;hubReturn.onclick=()=>{if(hubPeer)hubPeer.focus();};
 let sheetBrowser=null,sheetOwner=false;
 masterToggle.onclick=()=>{pendingMaster=true;showMaster();};masterClose.onclick=()=>{pendingMaster=false;sheetBrowser?.close();block.hidden=true;masterToggle.setAttribute("aria-expanded","false");masterToggle.focus();};
 showMaster=()=>{block.hidden=false;block.open=true;masterToggle.setAttribute("aria-expanded","true");if(sheetOwner&&pendingMaster)sheetBrowser?.open();};
 
 const PROFILE_KEY="SCBarcodezyOwnerMasterSetup_v1";let savedSetup=null;try{savedSetup=localStorage.getItem(PROFILE_KEY);}catch{}
 summary.textContent="Barcodezy Master · เจ้าของเท่านั้น";formStatus.setAttribute("role","status");formStatus.textContent="ยังไม่ได้รับสิทธิ์ Google — ไม่มีข้อมูลบริษัทในเว็บ";input.rows=3;input.style.width="100%";input.placeholder="วาง JSON: OAuth Client ID / Master Sheet ID / บัญชีที่อนุญาต / format master-v1 (เก็บในหน้านี้เท่านั้น)";input.autocomplete="off";remember.type="checkbox";remember.id="scb-remember-owner-setup";rememberLabel.htmlFor=remember.id;rememberLabel.append(remember,document.createTextNode(" จำการตั้งค่าบนเครื่องนี้ (เก็บเฉพาะ ID/บัญชีสำหรับเชื่อมต่อ ไม่เก็บ Token หรือข้อมูลสินค้า)"));rememberLabel.style.cssText="display:block;margin:8px 0";remember.onchange=()=>{if(!remember.checked){try{localStorage.removeItem(PROFILE_KEY);}catch{}}};
 for(const [button,label] of [[prepare,"เตรียมเชื่อมต่อ"],[enter,"เข้าสู่ระบบบริษัท"],[leave,"ออกจากระบบ"],[refresh,"ตรวจข้อมูลล่าสุด"],[forget,"ลืมการตั้งค่าบนเครื่องนี้"]]){button.type="button";button.textContent=label;button.style.cssText="margin:4px;padding:9px;border:1px solid #962135;border-radius:7px;background:#fff;color:#962135";button.disabled=button!==prepare&&button!==forget;}
 loginHint.id="direct-company-login-hint";loginHint.setAttribute("role","status");loginHint.hidden=!requestedBarcode;loginHint.textContent="เข้าสู่ระบบบริษัทก่อนสร้างบาร์โค้ด · ระบบจะเปิดหน้าที่เลือกให้อัตโนมัติ";loginHint.style.cssText="padding:12px;background:#fff4d8;color:#663d00;border-radius:8px;font-weight:700";
 block.append(summary,masterClose,hubReturn,loginHint,formStatus,input,rememberLabel,prepare,enter,refresh,leave,forget);badge.after(masterToggle,block);if(!hubBridge){masterToggle.hidden=true;masterClose.hidden=true;}
 // Keep setup/refresh in the Master sidebar, not the center of the production launchpad.
 if(!ssoMode)showMaster();else{block.hidden=true;masterToggle.hidden=true;}
 showCompanyLogin=()=>{if(active==="barcode.html")close();if(ssoMode){badge.textContent="กำลังรอ Single Login จาก DHAS DESIGNPRO · ยังไม่เปิดข้อมูลบริษัท";if(ssoCanManage)showMaster();return;}showMaster();loginHint.hidden=false;if(!enter.disabled)enter.focus();else if(!input.hidden)input.focus();};
 function load(path){return new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=path;s.onload=resolve;s.onerror=reject;document.head.append(s);});}
 let libraries=load("assets/js/direct-sheets-core.js");
 if(!ssoMode)libraries=libraries.then(()=>load("assets/js/direct-google-provider.js"));
 if(ssoMode){
  for(const el of [input,rememberLabel,prepare,enter,forget,leave])el.hidden=true;refresh.hidden=true;
  formStatus.textContent="กำลังรอ Single Login จาก DHAS DESIGNPRO";
  const provider=libraries.then(()=>import("./company-sso-provider.js?v=sheet-view01")).then(m=>m.createSsoProvider({
   onPermission:(manage,view)=>{const hadPermission=sheetOwner;ssoCanManage=manage;sheetOwner=manage&&view===true;block.classList.toggle("sheet-owner-panel",sheetOwner);masterToggle.hidden=!manage;refresh.hidden=!manage;leave.hidden=!manage;if(!sheetOwner)sheetBrowser?.close();if(!manage){block.hidden=true;if(hadPermission)pendingMaster=false;}else if(pendingMaster){if(active)close();showMaster();}},
   onData:data=>{catalog=data;deliver();tellHub();refresh.disabled=!data;if(!data&&active==="barcode.html"){pendingBarcode=selected;showCompanyLogin();}if(data&&pendingMaster&&sheetOwner&&!block.hidden)sheetBrowser?.open();if(data&&pendingBarcode!==null){const next=pendingBarcode;pendingBarcode=null;open("barcode.html",next);}},
   onStatus:msg=>{formStatus.textContent=msg;if(!catalog)badge.textContent=msg;}
  }));
  // This module is loaded only after a user opens the company Master entry; it does not start a Sheets read by itself.
  void import("./master-sheet-browser.js?v=sheet-view01").then(m=>{
   sheetBrowser=m.createMasterSheetBrowser({request:(action,options)=>provider.then(p=>p.readSheet(action,options)),isAuthorized:()=>sheetOwner&&!!catalog&&Date.now()<catalog.expiresAt});
   block.append(sheetBrowser.root);if(sheetOwner&&pendingMaster&&!block.hidden)sheetBrowser.open();
  }).catch(()=>{if(pendingMaster)formStatus.textContent+=" · ไม่สามารถเปิดตัวดูชีต";});
  void provider.catch(()=>{badge.textContent="Single Login ยังไม่พร้อม · ไม่มีข้อมูลบริษัท";});
  ssoTicket=ticket=>{void provider.then(p=>p.connect(ticket)).catch(()=>{});};
  ssoDenied=reason=>{const msg=reason==="public"?"บัญชีนี้ยังไม่ได้รับสิทธิ์ Master บริษัท · ใช้งานฐาน Guest ได้":"Single Login ยังไม่พร้อม · ข้อมูลบริษัทถูกระงับ";badge.textContent=msg;formStatus.textContent=msg;if(reason==="public"&&pendingBarcode!==null){const m=pendingBarcode;pendingBarcode=null;location.assign("barcode.html?workspace=guest"+(m==="batch"?"&mode=batch":""));}};
  refresh.onclick=()=>{if(ssoCanManage)void provider.then(p=>p.refresh());};
  hubSignOut=leave.onclick=()=>{pendingBarcode=null;pendingMaster=false;sheetBrowser?.close();void provider.then(p=>p.signOut());};
 } else {
 async function prepareSetup(raw){try{prepare.disabled=true;enter.disabled=true;await libraries;const validated=window.SCBDIRECTCore.config(JSON.parse(raw));await window.SCBDirectGoogle.prepare(validated,{onData:data=>{catalog=data;deliver();tellHub();refresh.disabled=!data;if(!data&&active==="barcode.html"){pendingBarcode=selected;showCompanyLogin();}if(data&&remember.checked&&validated.format==="master-v1"){try{const minimal={format:validated.format,clientId:validated.clientId,sourceId:validated.sourceId,ownerEmail:validated.ownerEmail,minItems:validated.minItems};localStorage.setItem(PROFILE_KEY,JSON.stringify(minimal));localStorage.setItem("SCBarcodezyWorkspace","internal");}catch{}}if(data){loginHint.hidden=true;if(pendingBarcode!==null){const next=pendingBarcode;pendingBarcode=null;open("barcode.html",next);}}},onStatus:s=>{formStatus.textContent=s;}});input.value="";input.hidden=true;prepare.hidden=true;enter.disabled=false;leave.disabled=false;formStatus.textContent="พร้อมยืนยันบัญชีบริษัท · อ่านอย่างเดียว";}catch(e){input.hidden=false;prepare.hidden=false;formStatus.textContent="ตั้งค่าไม่สำเร็จ: "+e.message;}finally{prepare.disabled=false;}}
 prepare.onclick=()=>prepareSetup(input.value);
 if(savedSetup){remember.checked=true;prepareSetup(savedSetup);}
 forget.onclick=()=>{if(window.SCBDirectGoogle)window.SCBDirectGoogle.signOut();catalog=null;deliver();try{localStorage.removeItem(PROFILE_KEY);localStorage.removeItem("SCBarcodezyWorkspace");}catch{}remember.checked=false;input.value="";input.hidden=false;prepare.hidden=false;enter.disabled=true;leave.disabled=true;refresh.disabled=true;pendingBarcode=null;loginHint.hidden=true;formStatus.textContent="ลืมการตั้งค่าบนเครื่องนี้แล้ว";tellHub();};
 enter.onclick=()=>window.SCBDirectGoogle.signIn();
 refresh.onclick=()=>window.SCBDirectGoogle.refresh();
 hubSignOut=leave.onclick=()=>{pendingBarcode=null;loginHint.hidden=true;if(window.SCBDirectGoogle)window.SCBDirectGoogle.signOut();catalog=null;deliver();tellHub();};
 }
 // Guard against expired or stale catalog even if the source refresh fails while this tab is idle.
 setInterval(()=>{if(catalog&&(Date.now()>=catalog.expiresAt||Date.now()-Date.parse(catalog.checkedAt)>=900000)){catalog=null;sheetBrowser?.close();sheetOwner=false;block.classList.remove("sheet-owner-panel");deliver();tellHub();if(active==="barcode.html"){pendingBarcode=selected;showCompanyLogin();}formStatus.textContent="ข้อมูลหมดอายุ โปรดเข้าสู่ระบบ/ตรวจข้อมูลอีกครั้ง";}},1000);
}
// Warm other tools on idle without delaying first barcode work.
function warm(){for(const name of Object.keys(tools))make(name);}
if("requestIdleCallback" in window)requestIdleCallback(warm,{timeout:2000});else setTimeout(warm,800);
})();
