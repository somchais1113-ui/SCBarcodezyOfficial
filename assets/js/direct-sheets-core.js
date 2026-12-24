/* Pure, provider-independent read-only catalog validation. No company identifiers or records. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.SCBDIRECTCore=api;})(typeof window==="object"?window:globalThis,function(){
"use strict";
const text=v=>String(v??"").trim(),norm=s=>text(s).replace(/\s+/g," ").toLowerCase();
function valid(s,n){if(!new RegExp("^\\d{"+n+"}$").test(s)||/^0+$/.test(s))return false;let sum=0;for(let i=s.length-2,j=0;i>=0;i--,j++)sum+=Number(s[i])*(j%2?1:3);return (10-sum%10)%10===Number(s.slice(-1));}
const keys=new Set(["item","ean","eanAlt","thai","english","country","title","productName",...["q","g","a"].flatMap(x=>[1,2,3,4].map(n=>x+n))]);
function config(v){
 if(!v||typeof v!=="object"||!/^\d+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(text(v.clientId))||!/^[-_A-Za-z0-9]{20,150}$/.test(text(v.sourceId))||!/^\S+@dhas\.com$/i.test(text(v.ownerEmail))||!Array.isArray(v.tabs)||v.tabs.length<1||v.tabs.length>20)throw Error("กรอก OAuth client, แหล่งข้อมูลและบัญชีเจ้าของให้ถูกต้อง");
 const ids=new Set(),tabs=v.tabs.map(tab=>{
  if(!Number.isSafeInteger(tab.id)||tab.id<0||ids.has(tab.id)||!tab.fields||typeof tab.fields!=="object")throw Error("การจับคู่แท็บไม่ถูกต้อง");
  ids.add(tab.id);const fields={};for(const [k,f] of Object.entries(tab.fields)){if(!keys.has(k)||!Array.isArray(f)||f.length!==2||!Number.isSafeInteger(f[0])||f[0]<1||f[0]>1000||!text(f[1]))throw Error("การจับคู่คอลัมน์ไม่ถูกต้อง");fields[k]=[f[0],text(f[1])];}
  if(!fields.item||!fields.ean)throw Error("ต้องระบุ Item และ EAN");return{id:tab.id,fields};
 });
 const minItems=Number(v.minItems||1);if(!Number.isSafeInteger(minItems)||minItems<1||minItems>50000)throw Error("ยอดข้อมูลขั้นต่ำไม่ถูกต้อง");
 return{clientId:text(v.clientId),sourceId:text(v.sourceId),ownerEmail:text(v.ownerEmail).toLowerCase(),tabs,minItems};
}
function letter(n){let s="";while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;}
function ranges(t,tabTitle){const q="'"+tabTitle.replace(/'/g,"''")+"'";return Object.values(t.fields).map(f=>q+"!"+letter(f[0])+":"+letter(f[0]));}
function country(s){const v=text(s).toUpperCase(),d={THAILAND:"THA",CHINA:"CHN",INDIA:"IND",JAPAN:"JPN",VIETNAM:"VNM","ประเทศไทย":"THA","ประเทศจีน":"CHN","ประเทศอินเดีย":"IND","ประเทศญี่ปุ่น":"JPN","ประเทศเวียดนาม":"VNM"};const p=v.match(/^([A-Z]{3})\s*[:：]\s*(.+)$/),x=d[v]||(p&&d[p[2]]===p[1]?p[1]:"")||v;return /^(THA|CHN|IND|JPN|VNM|MYS|KOR|TWN|HKG|SGP|USA|CAN|GBR|DEU|FRA|AUS|NZL|IDN|PHL|KHM|LAO|MMR)$/.test(x)?x:"";}
const brands=[["QUANTUM",/^(?:QUANTUM\b|ควอนตั้ม)/i],["ELEPHANT",/^(?:ELEPHANT\b|ตราช้าง)/i],["ELFEN",/^(?:ELFEN\b|เอลเฟ่น)/i],["MASTER ART",/^(?:MASTER\s*ART\b|มาสเตอร์อาร์ต)/i],["UNI",/^UNI\b/i],["MITSUBISHI",/^MITSUBISHI\b/i],["ULTIMATUM",/^ULTIMATUM\b/i],["ARTIFACT",/^ARTIFACT\b/i],["CROSS",/^CROSS\b/i]];
function build(tabs,{minItems=1,previousItems=[]}={}){
 const groups=new Map(),owners=new Map(),gtins=new Map(),rows=[];let quarantine=0,packWarnings=0,conflicts=0;
 for(const tab of tabs){
  const entries=Object.entries(tab.fields),cols=tab.columns;if(!Array.isArray(cols)||cols.length!==entries.length)throw Error("คอลัมน์ไม่ครบ");
  let last=0;const c={};entries.forEach(([k,[,header]],i)=>{const a=cols[i].map(text);if(norm(a[0])!==norm(header))throw Error("หัวคอลัมน์เปลี่ยน: "+k);c[k]=a;last=Math.max(last,a.length);});
  if(last<2||last>50001)throw Error("จำนวนแถวผิดปกติ");
  for(let i=1;i<last;i++){
   const get=k=>c[k]?.[i]||"",item=get("item"),eans=[...new Set([get("ean"),get("eanAlt")].filter(s=>valid(s,13)))];
   if(!item&&!get("ean")&&!get("eanAlt"))continue;
   if(!/^\d{6}$/.test(item)){quarantine++;continue;}
   if(eans.length>1)conflicts++;
   const row={item,eans,title:get("title"),thai:get("thai"),english:get("english"),country:country(get("country")),productName:get("productName"),levels:{}};
   for(let n=1;n<=4;n++){const gt=[...new Set([get("g"+n),get("a"+n)].filter(s=>valid(s,14)))],q=get("q"+n),qty=/^(?:[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)$/.test(q)&&Number.isSafeInteger(Number(q.replace(/,/g,"")))?q.replace(/,/g,""):"";if(get("g"+n)||get("a"+n)||q){row.levels[n]={gtin:gt.length===1?gt[0]:"",qty,valid:gt.length===1&&!!qty};if(!row.levels[n].valid)packWarnings++;}}
   if(!groups.has(item))groups.set(item,[]);groups.get(item).push(row);
   for(const ean of eans){if(!owners.has(ean))owners.set(ean,new Set());owners.get(ean).add(item);}
  }
 }
 if(groups.size<minItems||previousItems.some(x=>!groups.has(x)))throw Error("ข้อมูลสินค้าไม่ครบหรือมีรหัสที่หายไป — ระงับเพื่อให้ตรวจต้นทาง");
 const unique=(a,k)=>{const vals=[...new Set(a.map(r=>r[k]).filter(Boolean))];return vals.length===1?vals[0]:"";};
 let ambiguous=0,missingEAN=0;
 for(const [item,records] of [...groups].sort((a,b)=>a[0].localeCompare(b[0]))){
  const eans=[...new Set(records.flatMap(r=>r.eans))].sort();if(!eans.length)missingEAN++;if(eans.length>1||eans.some(e=>owners.get(e).size!==1))ambiguous++;
  for(const ean of eans){
   const sources=records.filter(r=>r.eans.length===1&&r.eans[0]===ean),r={item,ean,blocked:!sources.length||owners.get(ean).size!==1,title:unique(sources,"title"),thai:unique(sources,"thai"),english:unique(sources,"english"),country:unique(sources,"country"),productName:unique(sources,"productName"),brand:"",levels:{}};
   const bs=brands.filter(x=>[r.english,r.thai,r.productName].some(v=>x[1].test(v)));if(bs.length===1)r.brand=bs[0][0];
   for(let n=1;n<=4;n++){const pairs=sources.map(x=>x.levels[n]).filter(Boolean),validPairs=pairs.filter(x=>x.valid);const set=new Set(validPairs.map(x=>x.gtin+"|"+x.qty));r.levels[n]={};if(!r.blocked&&set.size===1&&validPairs.length===pairs.length){const [gtin,qty]=[...set][0].split("|");r.levels[n]={gtin,qty};if(!gtins.has(gtin))gtins.set(gtin,new Set());gtins.get(gtin).add(item+"|"+ean+"|"+n);}}
   rows.push(r);
  }
 }
 for(const r of rows)for(let n=1;n<=4;n++)if(r.levels[n].gtin&&gtins.get(r.levels[n].gtin).size>1)r.levels[n]={};
 return{rows,items:groups.size,ean:owners.size,tabs:tabs.length,ambiguous,missingEAN,quarantine,packWarnings,conflicts,itemList:[...groups.keys()].sort()};
}
return{config,ranges,build,valid};
});
