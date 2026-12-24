/* Owner-only internal engine adapter. No storage, network requests, public catalog or manual fallback. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const fresh=t=>{const age=Date.now()-Date.parse(t);return Number.isFinite(age)&&age>=-30000&&age<15*60*1000;};
function valid(v,n){if(typeof v!=="string"||!new RegExp("^\\d{"+n+"}$").test(v)||/^0+$/.test(v))return false;let sum=0;for(let i=v.length-2,j=0;i>=0;i--,j++)sum+=Number(v[i])*(j%2?1:3);return (10-sum%10)%10===Number(v.slice(-1));}
const level=()=>["ean13","ean13then"].includes($("gtinLevel").value)?"0":$("gtinLevel").value;
const text=v=>typeof v==="string"?v:"";
const managed={title:"title",subtitle:"subtitle",thaiName:"thaiName",gtin13:"gtin13",manualItf14:"manualItf14",location:"location",qty:"qty",ean13ThenEnName:"ean13ThenEnName",ean13ThenThName:"ean13ThenThName"};
let state=null,summary=null,seq=0,pending=null;
function clear(msg="กรอกรหัสและค้นหาข้อมูลภายใน"){state=null;pending=null;seq++;$("internalResult").textContent=msg;$("internalChoice").hidden=true;$("internalEan").replaceChildren();refresh();}
function refresh(){window.SCBarcodezyRefresh?.();}
function model(raw={}){
 const r=state,levelValue=raw.gtinLevel||$("gtinLevel").value,lv=["ean13","ean13then"].includes(levelValue)?"0":levelValue;
 let issues=["ยังไม่มีข้อมูลภายในที่ผ่านการตรวจสอบ"];
 let good=r&&fresh(r.checkedAt)&&summary&&r.revision===summary.revision&&r.level===lv&&($("internalCode").value.trim()===r.item||$("internalCode").value.trim()===r.ean);
 if(good){issues=[];if(!valid(r.ean,13))issues.push("EAN-13 ไม่ถูกต้อง");
  if(lv!=="0"){if(!valid(r.gtin,14)||!/^[1-9]\d*$/.test(r.qty))issues.push("GTIN/QTY ไม่ครบหรือขัดแย้ง");if(!r.title||!r.thai||!r.english||!r.country)issues.push("ชื่อสินค้าหรือประเทศยังไม่ครบ");}
  if(levelValue==="ean13then"&&(!r.english||!r.thai))issues.push("ชื่อสินค้าสองภาษาไม่ครบ");
 }
 const x=good?r:{};
 return {gtinLevel:levelValue,title:text(x.title),subtitle:text(x.english),thaiName:text(x.thai),gtin13:text(x.ean),manualItf14:text(x.gtin),location:text(x.country),qty:text(x.qty),ean13ThenEnName:text(x.english),ean13ThenThName:text(x.thai),grossWeight:text(raw.grossWeight),lotNo:text(raw.lotNo),_smartIssues:issues};
}
function syncUI(){const d=model();for(const [key,id] of Object.entries(managed)){const el=$(id);if(!el)continue;const v=d[key];if(el.tagName==="SELECT"&&![...el.options].some(x=>x.value===v))el.add(new Option(v||"—",v));el.value=v;el.readOnly=true;el.disabled=true;}}
window.SCProductData={isEnabled:()=>true,single: model,syncUI,batch:()=>({items:[],errors:["Internal pilot: single item only"],lists:{}})};
function send(type,extra={}){
 const test=window.SCB_SYNTHETIC_TEST===true;
 const runner=google.script.run.withSuccessHandler(value=>handle(type==="lookup"?{type:"lookupResult",id:extra.id,result:value}:{type:"status",status:value})).withFailureHandler(()=>handle(type==="lookup"?{type:"lookupResult",id:extra.id,result:null}:{type:"status",status:null}));
 if(type==="lookup"){if(test)runner.internalEngineTestLookup(extra.code,extra.level,extra.choice);else runner.internalLookup(extra.code,extra.level,extra.choice);}
 else{if(test)runner.internalEngineTestStatus();else runner.internalCatalogStatus();}
}
function request(choice=""){
 const code=$("internalCode").value.trim(),lv=level();clear();
 if(!summary||!fresh(summary.checkedAt)||(!/^\d{6}$/.test(code)&&!valid(code,13))){$("internalResult").textContent="ต้องยืนยันข้อมูลล่าสุดและใส่รหัส 6/13 หลัก";return;}
 const id=seq;pending={id,code,lv,choice};$("internalResult").textContent="กำลังค้นหา...";send("lookup",{id,code,level:lv,choice});
 setTimeout(()=>{if(pending?.id===id){clear("ไม่ตอบกลับจากฐานข้อมูลภายใน");}},12000);
}
function handle(m){
 if(m.type==="status"){
  const s=m.status;if(!s||!Number.isInteger(s.items)||s.items<=0||!Number.isInteger(s.ean)||!Number.isInteger(s.revision)||!fresh(s.checkedAt)){summary=null;clear("ฐานข้อมูลไม่พร้อมหรือหมดอายุ");$("internalSearch").disabled=true;$("internalCode").disabled=true;return;}
  if(summary&&s.revision!==summary.revision)clear("ฐานข้อมูลอัปเดต กรุณาค้นหาใหม่");
  summary=s;$("internalStatus").textContent=(window.SCB_SYNTHETIC_TEST?"TEST ONLY · ":"")+s.items+" สินค้า · "+s.ean+" EAN · "+s.tabs+" แท็บ · Revision "+s.revision+" · ตรวจล่าสุด "+new Date(s.checkedAt).toLocaleString("th-TH",{timeZone:"Asia/Bangkok"});
  $("internalSearch").disabled=false;$("internalCode").disabled=false;return;
 }
 if(m.type!=="lookupResult"||!pending||m.id!==pending.id||pending.code!==$("internalCode").value.trim()||pending.lv!==level())return;
 const p=pending;pending=null;const r=m.result;
 if(!r||!fresh(r.checkedAt)||!summary||r.revision!==summary.revision){clear("ข้อมูลหมดอายุหรือ Revision ไม่ตรงกัน");return;}
 if(r.status==="choose"&&r.item===p.code&&Array.isArray(r.choices)&&r.choices.length>1&&r.choices.every(x=>valid(x,13))){
   $("internalChoice").hidden=false;for(const ean of r.choices)$("internalEan").append(new Option(ean,ean));$("internalResult").textContent="พบหลาย EAN กรุณาเลือกให้ตรงกับสินค้า";return;
 }
 if(!["ok","review"].includes(r.status)||!valid(r.ean,13)||r.level!==p.lv||(r.item!==p.code&&r.ean!==p.code)||(p.choice&&p.choice!==r.ean)){clear("ไม่พบข้อมูลที่ตรวจสอบได้");return;}
 if(p.lv!=="0"&&(!valid(r.gtin,14)||!/^[1-9]\d*$/.test(r.qty))){clear("GTIN/QTY ไม่ครบหรือขัดแย้ง — ห้ามสร้างเลขเอง");return;}
 state={item:text(r.item),ean:r.ean,gtin:text(r.gtin),qty:text(r.qty),title:text(r.title),thai:text(r.thai),english:text(r.english),country:text(r.country),level:r.level,checkedAt:r.checkedAt,revision:r.revision};
 $("internalResult").textContent="พบสินค้า "+r.item+" · EAN "+r.ean+(Array.isArray(r.issues)&&r.issues.length?" · "+r.issues.join(" · "):"");refresh();
}
$("internalCode").addEventListener("input",()=>clear());
$("gtinLevel").addEventListener("change",()=>clear("เปลี่ยน Level แล้ว กรุณาค้นหาใหม่"));
$("internalSearch").onclick=()=>request();
$("internalConfirm").onclick=()=>request($("internalEan").value);
$("internalCode").addEventListener("keydown",e=>{if(e.key==="Enter"&&!$("internalSearch").disabled){e.preventDefault();request();}});
async function start(){
 try{
 if(!window.google?.script?.run)throw Error();
 send("status");setInterval(()=>{if(!summary||!fresh(summary.checkedAt)){summary=null;clear("ข้อมูลหมดอายุ กรุณารอการตรวจสอบ");$("internalSearch").disabled=true;$("internalCode").disabled=true;}send("status");},60000);
 }catch{$("internalStatus").textContent="เข้าใช้ผ่านหน้าบัญชีบริษัทเท่านั้น";}
}
start();
})();
