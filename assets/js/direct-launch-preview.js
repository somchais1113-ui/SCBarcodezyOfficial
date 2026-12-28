/* Opt-in, synthetic-only performance pilot. Default landing and production routes unchanged. */
(function(){
"use strict";
const mode=new URLSearchParams(location.search).get("workspace"),company=mode==="direct-company-pilot";if(mode!=="direct-preview"&&!company)return;
const tools={"barcode.html":"Barcode Generator","studio.html":"Template Studio","carton.html":"Carton Studio","sticker.html":"Sticker Studio"};
const frames=new Map(), panel=document.createElement("section"), head=document.createElement("header"), back=document.createElement("button"), status=document.createElement("span"), badge=document.createElement("div");
let active=null, selected=null, clickAt=0,lastFocus=null,catalog=null;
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
 const block=document.createElement("details"),summary=document.createElement("summary"),formStatus=document.createElement("p"),input=document.createElement("textarea"),prepare=document.createElement("button"),enter=document.createElement("button"),leave=document.createElement("button"),refresh=document.createElement("button");
 block.open=true;block.style.cssText="max-width:760px;margin:12px auto;padding:12px;background:white;color:#17283e;border:1px solid #cfd8e3;border-radius:10px";
 summary.textContent="ตั้งค่า Direct Workspace · เจ้าของเท่านั้น";formStatus.setAttribute("role","status");formStatus.textContent="ยังไม่ได้รับสิทธิ์ Google — ไม่มีข้อมูลบริษัทในเว็บ";input.rows=3;input.style.width="100%";input.placeholder="วาง JSON: OAuth Client ID / Master Sheet ID / บัญชีที่อนุญาต / format master-v1 (เก็บในหน้านี้เท่านั้น)";input.autocomplete="off";
 for(const [button,label] of [[prepare,"เตรียมเชื่อมต่อ"],[enter,"เข้าสู่ระบบบริษัท"],[leave,"ออกจากระบบ"],[refresh,"ตรวจข้อมูลล่าสุด"]]){button.type="button";button.textContent=label;button.style.cssText="margin:4px;padding:9px;border:1px solid #962135;border-radius:7px;background:#fff;color:#962135";button.disabled=button!==prepare;}
 block.append(summary,formStatus,input,prepare,enter,refresh,leave);badge.after(block);
 function load(path){return new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=path;s.onload=resolve;s.onerror=reject;document.head.append(s);});}
 let libraries=load("assets/js/direct-sheets-core.js").then(()=>load("assets/js/direct-google-provider.js"));
 prepare.onclick=async()=>{try{prepare.disabled=true;enter.disabled=true;await libraries;await window.SCBDirectGoogle.prepare(JSON.parse(input.value),{onData:data=>{catalog=data;deliver();refresh.disabled=!data;},onStatus:s=>{formStatus.textContent=s;}});input.value="";input.hidden=true;enter.disabled=false;leave.disabled=false;formStatus.textContent="พร้อมยืนยันบัญชีบริษัท · อ่านอย่างเดียว";}catch(e){formStatus.textContent="ตั้งค่าไม่สำเร็จ: "+e.message;}finally{prepare.disabled=false;}};
 enter.onclick=()=>window.SCBDirectGoogle.signIn();
 refresh.onclick=()=>window.SCBDirectGoogle.refresh();
 leave.onclick=()=>{window.SCBDirectGoogle.signOut();catalog=null;deliver();};
 // Guard against expired or stale catalog even if the source refresh fails while this tab is idle.
 setInterval(()=>{if(catalog&&(Date.now()>=catalog.expiresAt||Date.now()-Date.parse(catalog.checkedAt)>=900000)){catalog=null;deliver();formStatus.textContent="ข้อมูลหมดอายุ โปรดเข้าสู่ระบบ/ตรวจข้อมูลอีกครั้ง";}},1000);
}
// Warm other tools on idle without delaying first barcode work.
function warm(){for(const name of Object.keys(tools))make(name);}
if("requestIdleCallback" in window)requestIdleCallback(warm,{timeout:2000});else setTimeout(warm,800);
})();
