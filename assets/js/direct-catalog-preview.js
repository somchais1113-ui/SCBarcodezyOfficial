/* Synthetic-only adapter for original Barcodezy engine. No network, storage, Google credentials,
   company records or Guest fallback. Real provider must be separately authenticated/approved. */
(function(){
"use strict";
const $=id=>document.getElementById(id),v=x=>typeof x==="string"?x:"";
const company=new URLSearchParams(location.search).get("workspace")==="direct-company-pilot";
const parse=value=>{const s=v(value).replace(/\r\n?/g,"\n").trim();if(!s)return [];return s.split("\n").flatMap(line=>line.split(/[\t,;]/).flatMap(cell=>{const t=cell.trim();return t?t.split(/[ \u00a0\u202f]+/).map(x=>/^"\d{6}(?:\d{7})?"$/.test(x)?x.slice(1,-1):x):[""];}));};
function withCheck(base){let n=0;for(let i=base.length-1,j=0;i>=0;i--,j++)n+=Number(base[i])*(j%2?1:3);return base+(10-n%10)%10;}
function valid(s,n){return new RegExp("^\\d{"+n+"}$").test(s)&&!/^0+$/.test(s)&&withCheck(s.slice(0,-1))===s;}
const items=["000101","000102","000103","000104","000105","000106","000107","000108","000109","000110"];
const syntheticRecords=items.map((item,i)=>{const ean=withCheck("200000"+item),levels={};for(let l=1;l<=4;l++)levels[l]={gtin:withCheck(String(l)+ean.slice(0,-1)),qty:String((i+1)*l*2)};return{item,ean,levels,title:"TEST ONLY – NOT FOR PRINT",english:"Synthetic product "+(i+1),thai:"สินค้าจำลอง "+(i+1),country:"THA",brand:"TEST"};});
let records=company?[]:syntheticRecords,byItem=new Map(),byEAN=new Map(),summary=null;
function index(){byItem=new Map();byEAN=new Map();for(const r of records){for(const [m,k] of [[byItem,r.item],[byEAN,r.ean]]){if(!m.has(k))m.set(k,[]);m.get(k).push(r);}}}index();
const singleFields={title:"title",subtitle:"subtitle",thaiName:"thaiName",manualItf14:"manualItf14",location:"location",qty:"qty",ean13ThenEnName:"ean13ThenEnName",ean13ThenThName:"ean13ThenThName"},batchFields={title:"batchTitleList",subtitle:"batchSubtitleList",thaiName:"batchThaiNameList",manualItf14:"batchItf14List",location:"batchLocationList",qty:"batchQtyList",ean13ThenEnName:"batchEan13ThenEnNameList",ean13ThenThName:"batchEan13ThenThNameList"};
let ready=false,overrides=new Map(),lastTable="";
const fresh=()=>ready&&(!company||(summary&&Date.now()<summary.expiresAt&&Date.now()-Date.parse(summary.checkedAt)<900000));
function find(code,lv,job={}){
 const blank={gtinLevel:lv,gtin13:"",manualItf14:"",title:"",subtitle:"",thaiName:"",location:"",qty:"",ean13ThenEnName:"",ean13ThenThName:"",grossWeight:v(job.grossWeight),lotNo:v(job.lotNo),_smartIssues:[]};
 const fail=x=>({...blank,_smartIssues:[x]});
 if(!fresh())return fail(company?"ข้อมูลบริษัทไม่พร้อมหรือหมดอายุ":"กำลังเตรียมข้อมูลทดสอบ");
 if(!/^\d{6}$/.test(code)&&!valid(code,13))return fail("กรอกรหัส Item 6 หลัก หรือ EAN-13 ที่ถูกต้อง");
 const hits=byItem.get(code)||byEAN.get(code);if(!hits?.length)return fail("ไม่พบรหัสในฐานข้อมูล");if(hits.length!==1)return fail("พบหลาย EAN/Item กรุณาระบุ EAN ที่ตรงสินค้า: "+hits.map(x=>x.ean).join(", "));const r=hits[0];if(r.blocked)return fail("EAN ขัดแย้งในต้นทาง");if(company&&$("directBrand").value&&$("directBrand").value!==(r.brand||"unknown"))return fail("Brand ไม่ตรงกับตัวกรอง");
 const ean=["ean13","ean13then"].includes(lv),pack=r.levels[lv]||{};
 if(!ean&&(!valid(v(pack.gtin),14)||!/^[1-9]\d*$/.test(v(pack.qty))))return fail("GTIN/QTY ไม่ครบหรือขัดแย้ง");if((!ean||lv==="ean13then")&&(!r.thai||!r.english))return fail("ชื่อไทย/อังกฤษไม่ครบ");if(!ean&&(!r.title||!/^[A-Z]{3}$/.test(r.country)))return fail("ชื่อย่อ/ประเทศไม่ครบ");
 return {...blank,gtin13:r.ean,manualItf14:v(pack.gtin),title:r.title,subtitle:r.english,thaiName:r.thai,location:r.country,qty:v(pack.qty),ean13ThenEnName:r.english,ean13ThenThName:r.thai};
}
function single(raw={}){return find($("gtin13").value.trim(),raw.gtinLevel||$("gtinLevel").value,raw);}
function batch(){
 const codes=parse($("batchGtin13List").value),errors=[],seen=new Set();
 if(codes.length>300)errors.push("สูงสุด 300 รหัสต่อครั้ง");
 function jobs(id){const a=$(id).value.replace(/\r/g,"").trim(),list=a?a.split("\n"):[];if(list.length>1&&list.length!==codes.length)errors.push("จำนวน G.W. / LOT ต้องตรงกับจำนวนรหัส");return list;}
 const w=jobs("batchGrossWeightList"),l=jobs("batchLotNoList"),level=$("batchGtinLevel").value;
 return {items:codes.slice(0,300).map((c,i)=>{const lv=overrides.get(i+"|"+c)||level,d=find(c,lv,{grossWeight:w.length===1?w[0]:w[i]||"",lotNo:l.length===1?l[0]:l[i]||""});if(d.gtin13){const k=d.gtin13+"|"+lv;if(seen.has(k))d._smartIssues.push("EAN และ Level ซ้ำ");seen.add(k);}return d;}),errors,lists:{gtin13:codes}};
}
function set(el,value){if(!el)return;if(el.tagName==="SELECT"&&![...el.options].some(x=>x.value===value))el.add(new Option(value||"—",value));el.value=value;}
$("gtin13").value="";$("batchGtin13List").value="";
const banner=document.createElement("div");banner.style.cssText="background:#fff3c9;color:#663d00;border:1px solid #d9bc70;padding:12px;border-radius:10px;margin:12px 0;font-size:14px";banner.setAttribute("role","status");banner.id="directCatalogStatus";
banner.textContent=company?"COMPANY DIRECT PILOT · รอการยืนยันบัญชีบริษัท":"DIRECT PREVIEW · TEST ONLY – NOT FOR PRINT · กำลังเตรียมข้อมูลจำลอง";
document.querySelector(".mode-grid").after(banner);
const brand=document.createElement("select"),audit=document.createElement("details"),query=document.createElement("input"),result=document.createElement("div"),brandLabel=document.createElement("label");brand.id="directBrand";brandLabel.textContent="Brand (ชื่อสินค้าระบุชัด)";brandLabel.htmlFor="directBrand";brand.add(new Option("All Brands",""));const hd=document.createElement("summary");hd.textContent="Smart Database · ค้นหาสินค้า";query.placeholder="Item / EAN / ชื่อสินค้า";audit.append(hd,query,result);result.style.cssText="max-height:250px;overflow:auto";banner.after(brandLabel,brand,audit);brandLabel.hidden=brand.hidden=audit.hidden=!company;
function search(){if(!company)return;result.replaceChildren();if(!fresh())return;const q=query.value.trim().toLowerCase(),b=brand.value;const rows=records.filter(r=>(!b||b===(r.brand||"unknown"))&&(!q||[r.item,r.ean,r.title,r.english,r.thai].some(x=>v(x).toLowerCase().includes(q))));const p=document.createElement("p");p.textContent=rows.length+" EAN (แสดง 25 รายการแรก)";result.append(p);for(const r of rows.slice(0,25)){const bt=document.createElement("button");bt.type="button";bt.style.cssText="display:block;width:100%;text-align:left;margin:3px";bt.textContent=r.item+" · "+r.ean+" · "+(r.english||r.thai||r.productName||"—");bt.onclick=()=>{if(!$("batchSection").classList.contains("hidden"))$("batchGtin13List").value=[$("batchGtin13List").value.trim(),r.ean].filter(Boolean).join("\n");else $("gtin13").value=r.ean;window.SCBarcodezyRefresh();};result.append(bt);}}
brand.onchange=()=>{search();window.SCBarcodezyRefresh();};query.oninput=search;
const bstat=document.createElement("p"),table=document.createElement("div");bstat.id="directBatchStatus";$("batchGtin13List").after(bstat);bstat.after(table);table.style.cssText="max-height:230px;overflow:auto";
const singleLabel=document.querySelector('label[for=gtin13]'),batchLabel=document.querySelector('label[for=batchGtin13List]');if(singleLabel)singleLabel.textContent="Item Number (6 หลัก) / EAN-13";if(batchLabel)batchLabel.textContent="Item Number / EAN-13 หลายรายการ";
$("gtin13").placeholder=company?"รหัส 6 หลัก หรือ EAN-13":"ตัวอย่าง 000101";$("batchGtin13List").placeholder=company?"วางรหัสหลายรายการจาก Excel / Sheets":"ทดลอง 000101 ถึง 000110; newline / tab / comma / space";
for(const id of [...Object.values(singleFields),...Object.values(batchFields)]){const el=$(id);if(el){el.readOnly=true;if(el.tagName==="SELECT")el.disabled=true;}}
for(const b of document.querySelectorAll('button[onclick="loadSample()"],button[onclick="loadEan13Sample()"],button[onclick="loadBatchSample()"],button[onclick="fillBatchFromCurrentForm()"]'))b.hidden=true;
function syncUI(){
 const d=single(),b=batch();for(const [k,id] of Object.entries(singleFields))set($(id),d[k]||"");
 for(const [k,id] of Object.entries(batchFields))set($(id),b.items.map(x=>x[k]||"").join("\n"));
 bstat.textContent=b.items.length+" รายการ · ผ่าน "+b.items.filter(x=>!x._smartIssues.length).length+" · ระงับ "+b.items.filter(x=>x._smartIssues.length).length;
 if(company){const codes=parse($("batchGtin13List").value),key=JSON.stringify([codes,$("batchGtinLevel").value,[...overrides],summary?.revision,fresh(),brand.value]);if(key!==lastTable){lastTable=key;table.replaceChildren();b.items.forEach((d,i)=>{const row=document.createElement("div"),label=document.createElement("span"),sel=document.createElement("select");row.style.cssText="display:flex;gap:8px;align-items:center;padding:4px;border-bottom:1px solid #ddd";label.style.flex="1";label.textContent=(i+1)+". "+codes[i]+" · "+(d._smartIssues.length?d._smartIssues.join(" · "):(d.manualItf14||d.gtin13)+(d.qty?" · QTY "+d.qty:""));for(const [v,l] of [["","ตามชุด"],["ean13","EAN-13"],["ean13then","EAN TH/EN"],["1","LV1"],["2","LV2"],["3","LV3"],["4","LV4"]])sel.add(new Option(l,v));const k=i+"|"+codes[i];sel.value=overrides.get(k)||"";sel.onchange=()=>{sel.value?overrides.set(k,sel.value):overrides.delete(k);window.SCBarcodezyRefresh();};row.append(label,sel);table.append(row);});}}
}
$("batchGtin13List").addEventListener("input",()=>overrides.clear());$("batchGtinLevel").addEventListener("change",()=>overrides.clear());
window.SCProductData={isEnabled:()=>true,single,batch,syncUI};
if(company){window.addEventListener("message",e=>{if(e.origin!==location.origin||e.source!==window.parent||e.data?.type!=="SCB_DIRECT_COMPANY_CATALOG")return;const data=e.data.catalog;summary=data&&Array.isArray(data.rows)?data:null;records=summary?.rows||[];ready=!!summary;index();const prior=brand.value;brand.replaceChildren(new Option("All Brands · "+(summary?.items||0),""));const counts=new Map();for(const r of records){const b=r.brand||"unknown";if(!counts.has(b))counts.set(b,new Set());counts.get(b).add(r.item);}for(const [k,ids] of counts)brand.add(new Option((k==="unknown"?"ไม่ระบุ / ต้องตรวจ":k)+" · "+ids.size,k));if([...brand.options].some(x=>x.value===prior))brand.value=prior;banner.textContent=summary?"COMPANY DIRECT PILOT · "+summary.items+" สินค้า · "+summary.ean+" EAN · "+summary.tabs+" แหล่งข้อมูล · ตรวจต้นทาง "+new Date(summary.sourceCheckedAt||summary.checkedAt).toLocaleString("th-TH",{timeZone:"Asia/Bangkok"})+(summary.masterRevision?" · Revision "+summary.masterRevision:""):"ข้อมูลไม่พร้อม · ระงับการใช้งาน";search();window.SCBarcodezyRefresh();});setInterval(()=>{if(ready&&!fresh()){ready=false;summary=null;records=[];index();banner.textContent="หมดอายุข้อมูลหรือสิทธิ์ · ระงับการใช้";search();window.SCBarcodezyRefresh();}},1000);}
window.SCBarcodezyEngineReady.then(()=>{
 if(!company){ready=true;banner.textContent="DIRECT PREVIEW · TEST ONLY – NOT FOR PRINT · พร้อม 10 รหัสจำลอง 000101–000110";}
 window.SCBarcodezyRefresh();
 if(window.parent!==window)window.parent.postMessage({type:company?"SCB_DIRECT_COMPANY_ENGINE_READY":"SCB_DIRECT_PREVIEW_READY"},location.origin);
}).catch(()=>{banner.textContent="เตรียม Engine ไม่สำเร็จ";});
})();
