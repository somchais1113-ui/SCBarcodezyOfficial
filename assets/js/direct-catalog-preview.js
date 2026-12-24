/* Synthetic-only adapter for original Barcodezy engine. No network, storage, Google credentials,
   company records or Guest fallback. Real provider must be separately authenticated/approved. */
(function(){
"use strict";
const $=id=>document.getElementById(id),v=x=>typeof x==="string"?x:"";
const parse=value=>{const s=v(value).replace(/\r\n?/g,"\n").trim();if(!s)return [];return s.split("\n").flatMap(line=>line.split(/[\t,;]/).flatMap(cell=>{const t=cell.trim();return t?t.split(/[ \u00a0\u202f]+/).map(x=>/^"\d{6}(?:\d{7})?"$/.test(x)?x.slice(1,-1):x):[""];}));};
function withCheck(base){let n=0;for(let i=base.length-1,j=0;i>=0;i--,j++)n+=Number(base[i])*(j%2?1:3);return base+(10-n%10)%10;}
function valid(s,n){return new RegExp("^\\d{"+n+"}$").test(s)&&!/^0+$/.test(s)&&withCheck(s.slice(0,-1))===s;}
const items=["000101","000102","000103","000104","000105","000106","000107","000108","000109","000110"];
const records=items.map((item,i)=>{const ean=withCheck("200000"+item),levels={};for(let l=1;l<=4;l++)levels[l]={gtin:withCheck(String(l)+ean.slice(0,-1)),qty:String((i+1)*l*2)};return{item,ean,levels,title:"TEST ONLY – NOT FOR PRINT",english:"Synthetic product "+(i+1),thai:"สินค้าจำลอง "+(i+1),country:"THA",brand:"TEST"};});
const byItem=new Map(records.map(x=>[x.item,x])),byEAN=new Map(records.map(x=>[x.ean,x]));
const singleFields={title:"title",subtitle:"subtitle",thaiName:"thaiName",manualItf14:"manualItf14",location:"location",qty:"qty",ean13ThenEnName:"ean13ThenEnName",ean13ThenThName:"ean13ThenThName"},batchFields={title:"batchTitleList",subtitle:"batchSubtitleList",thaiName:"batchThaiNameList",manualItf14:"batchItf14List",location:"batchLocationList",qty:"batchQtyList",ean13ThenEnName:"batchEan13ThenEnNameList",ean13ThenThName:"batchEan13ThenThNameList"};
let ready=false;
function find(code,lv,job={}){
 const blank={gtinLevel:lv,gtin13:"",manualItf14:"",title:"",subtitle:"",thaiName:"",location:"",qty:"",ean13ThenEnName:"",ean13ThenThName:"",grossWeight:v(job.grossWeight),lotNo:v(job.lotNo),_smartIssues:[]};
 const fail=x=>({...blank,_smartIssues:[x]});
 if(!ready)return fail("กำลังเตรียมข้อมูลทดสอบ");
 if(!/^\d{6}$/.test(code)&&!valid(code,13))return fail("กรอกรหัส Item 6 หลัก หรือ EAN-13 ที่ถูกต้อง");
 const r=byItem.get(code)||byEAN.get(code);if(!r)return fail("ไม่พบรหัสในข้อมูลทดสอบ");
 const ean=["ean13","ean13then"].includes(lv),pack=r.levels[lv]||{};
 if(!ean&&(!valid(v(pack.gtin),14)||!/^[1-9]\d*$/.test(v(pack.qty))))return fail("GTIN/QTY ไม่ครบ");
 return {...blank,gtin13:r.ean,manualItf14:v(pack.gtin),title:r.title,subtitle:r.english,thaiName:r.thai,location:r.country,qty:v(pack.qty),ean13ThenEnName:r.english,ean13ThenThName:r.thai};
}
function single(raw={}){return find($("gtin13").value.trim(),raw.gtinLevel||$("gtinLevel").value,raw);}
function batch(){
 const codes=parse($("batchGtin13List").value),errors=[],seen=new Set();
 if(codes.length>300)errors.push("สูงสุด 300 รหัสต่อครั้ง");
 function jobs(id){const a=$(id).value.replace(/\r/g,"").trim(),list=a?a.split("\n"):[];if(list.length>1&&list.length!==codes.length)errors.push("จำนวน G.W. / LOT ต้องตรงกับจำนวนรหัส");return list;}
 const w=jobs("batchGrossWeightList"),l=jobs("batchLotNoList"),level=$("batchGtinLevel").value;
 return {items:codes.slice(0,300).map((c,i)=>{const d=find(c,level,{grossWeight:w.length===1?w[0]:w[i]||"",lotNo:l.length===1?l[0]:l[i]||""});if(d.gtin13){if(seen.has(d.gtin13))d._smartIssues.push("EAN ซ้ำ");seen.add(d.gtin13);}return d;}),errors,lists:{gtin13:codes}};
}
function set(el,value){if(!el)return;if(el.tagName==="SELECT"&&![...el.options].some(x=>x.value===value))el.add(new Option(value||"—",value));el.value=value;}
$("gtin13").value="";$("batchGtin13List").value="";
const banner=document.createElement("div");banner.style.cssText="background:#fff3c9;color:#663d00;border:1px solid #d9bc70;padding:12px;border-radius:10px;margin:12px 0;font-size:14px";banner.setAttribute("role","status");banner.id="directCatalogStatus";
banner.textContent="DIRECT PREVIEW · TEST ONLY – NOT FOR PRINT · กำลังเตรียมข้อมูลจำลอง";
document.querySelector(".mode-grid").after(banner);
const bstat=document.createElement("p");bstat.id="directBatchStatus";$("batchGtin13List").after(bstat);
const singleLabel=document.querySelector('label[for=gtin13]'),batchLabel=document.querySelector('label[for=batchGtin13List]');if(singleLabel)singleLabel.textContent="Item Number (6 หลัก) / EAN-13";if(batchLabel)batchLabel.textContent="Item Number / EAN-13 หลายรายการ";
$("gtin13").placeholder="ตัวอย่าง 000101";$("batchGtin13List").placeholder="ทดลอง 000101 ถึง 000110; newline / tab / comma / space";
for(const id of [...Object.values(singleFields),...Object.values(batchFields)]){const el=$(id);if(el){el.readOnly=true;if(el.tagName==="SELECT")el.disabled=true;}}
for(const b of document.querySelectorAll('button[onclick="loadSample()"],button[onclick="loadEan13Sample()"],button[onclick="loadBatchSample()"],button[onclick="fillBatchFromCurrentForm()"]'))b.hidden=true;
function syncUI(){
 const d=single(),b=batch();for(const [k,id] of Object.entries(singleFields))set($(id),d[k]||"");
 for(const [k,id] of Object.entries(batchFields))set($(id),b.items.map(x=>x[k]||"").join("\n"));
 bstat.textContent=b.items.length+" รายการ · ผ่าน "+b.items.filter(x=>!x._smartIssues.length).length+" · ระงับ "+b.items.filter(x=>x._smartIssues.length).length;
}
window.SCProductData={isEnabled:()=>true,single,batch,syncUI};
window.SCBarcodezyEngineReady.then(()=>{
 ready=true;banner.textContent="DIRECT PREVIEW · TEST ONLY – NOT FOR PRINT · พร้อม 10 รหัสจำลอง 000101–000110";
 window.SCBarcodezyRefresh();
 if(window.parent!==window)window.parent.postMessage({type:"SCB_DIRECT_PREVIEW_READY"},location.origin);
}).catch(()=>{banner.textContent="เตรียม Engine ไม่สำเร็จ";});
})();
