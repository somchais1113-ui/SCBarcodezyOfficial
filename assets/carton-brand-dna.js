/* SC Carton Master Template V2.0 review — source-derived full composition.
   Product pictures and document approval/production annotations are not included.
   Original outlined graphics remain independent selectable groups. */
const CartonBrandDNA=(()=>{
 const key='sc-carton-master-v2',catalog=CartonBuiltinBrandDNA.presets;
 const known=catalog.map(p=>p.id),cache=new Map(),local=new Map();
 let busy=false,selected='',loadSerial=0;
 const $=id=>document.getElementById(id),finite=x=>Number.isFinite(x);
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const isPart=p=>['wall','top','bottom'].includes(p);
 const sizePlacements={
  quantum:{panel:0,x:96/422,y:(386-318)/164,w:(337-96)/422,h:(415-386)/164},
  elephant:{panel:0,x:145/516,y:(513-470)/118,w:(371-145)/516,h:(542-513)/118},
  kioku:{panel:1,x:(396-197)/553,y:(440-413)/98,w:(550-396)/553,h:(460-440)/98},
  'elfen-glow':{panel:0,x:81/352,y:(522-449)/176,w:(270-81)/352,h:(546-522)/176},
  'elfen-luna':{panel:0,x:93/394,y:(513-432)/185,w:(276-93)/394,h:(536-513)/185}
 };
 function validate(p,id){
  if(p?.schema!==key||p.id!==id||!known.includes(id)||typeof p.name!=='string'||p.name.length>100||!Array.isArray(p.dimensionsMM)||p.dimensionsMM.length!==3||p.dimensionsMM.some(v=>!finite(v)||v<1||v>2500)||!['long-first','short-first','source-first-short'].includes(p.panelOrder)||!finite(p.sourceFlapDepthMM)||p.sourceFlapDepthMM<1||p.sourceFlapDepthMM>2000||!Array.isArray(p.assets)||!Array.isArray(p.elements)||p.elements.length<1||p.elements.length>250||p.assets.length>250)throw Error('Master Preset ไม่ถูกต้อง');
  for(const a of p.assets){
   if(!finite(a.ratio)||a.ratio<=0||a.ratio>5000||typeof a.data!=='string')throw Error('Asset ไม่ถูกต้อง');
   if(a.kind==='svg'){if(a.data.length>500000||!portableVector(a.data))throw Error('Master SVG ไม่รองรับ');}
   else if(a.kind==='png'){if(a.data.length>4000000||!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(a.data)||!Array.isArray(a.rasterPixels)||a.rasterPixels.length!==2||a.rasterPixels.some(v=>!Number.isInteger(v)||v<1||v>20000)||a.rasterPixels[0]*a.rasterPixels[1]>24000000)throw Error('Master PNG ไม่รองรับ');}
   else throw Error('Master Asset type ไม่รองรับ');
  }
  for(const e of p.elements){
   const q=e.placement;if(!Number.isInteger(e.panel)||e.panel<0||e.panel>3||!isPart(e.part)||!Number.isInteger(e.asset)||!p.assets[e.asset]||typeof e.name!=='string'||e.name.length>100||!q||![q.x,q.y,q.w,q.h].every(finite)||q.w<=0||q.h<=0||q.w>1.002||q.h>1.002||q.x<-.005||q.y<-.005||q.x+q.w>1.005||q.y+q.h>1.005)throw Error('Master placement ไม่ถูกต้อง · '+(e.name||''));
  }
  if(!Array.isArray(p.nonprintGuides)||p.nonprintGuides.length>24||p.nonprintGuides.some(q=>!Number.isInteger(q.panel)||q.panel<0||q.panel>3||!isPart(q.part)||![q.x,q.y,q.w,q.h].every(finite)||q.x<0||q.y<0||q.w<=0||q.h<=0||q.x+q.w>1.005||q.y+q.h>1.005))throw Error('Master guides ไม่ถูกต้อง');
  return p;
 }
 function fromExternal(p){
  if(Array.isArray(p.assets))return {...p,schema:key};
  if(!Array.isArray(p.elements))throw Error('ใช้ Master V2 Pack เท่านั้น · V1 มีเฉพาะโลโก้');
  const a=[],el=p.elements.map(({kind,data,ratio,rasterPixels,reviewNote,...rest})=>{const i=a.length;a.push({kind,data,ratio,...(rasterPixels?{rasterPixels}:{}),...(reviewNote?{reviewNote}:{})});return {...rest,asset:i};});
  return {...p,schema:key,assets:a,elements:el};
 }
 function importPack(raw){
  const p=raw?.schema===key&&Array.isArray(raw.presets)?raw.presets:raw?.schema===key&&raw.id?[raw]:null;
  if(!p||!p.length||p.length>5)throw Error('รองรับ SC Carton Master V2 เท่านั้น');
  const next=new Map();for(const x of p){if(next.has(x.id))throw Error('Preset ซ้ำ');next.set(x.id,validate(fromExternal(x),x.id));}return next;
 }
 function refresh(){
  const sel=$('brandPreset');sel.replaceChildren(new Option('Custom',''),...catalog.map(p=>new Option(p.name,p.id)));sel.value=selected;info();
 }
 function getMaster(id){return local.get(id)||cache.get(id);}
 function info(){
  const id=$('brandPreset').value,c=catalog.find(p=>p.id===id),p=getMaster(id);
  $('brandStatus').textContent=c?((p?.dimensionsMM||c.dimensionsMM).join(' × ')+' mm · '+(p?.elements.length||c.count)+' Artwork groups · '+(local.has(id)?'Local Master':'Built-in Master')+' · ตรวจข้อมูล SKU/จำนวนบรรจุ/ประเทศก่อนผลิต'+(p?.warning||c.warning?' · '+(p?.warning||c.warning):'')):'พร้อมใช้ Master Artwork '+catalog.length+' แบบ · เลือกแบรนด์จาก Toolbar';
 }
 async function load(id){
  const current=getMaster(id);if(current)return current;
  const c=catalog.find(p=>p.id===id);if(!c)throw Error('ไม่พบ Master Preset');
  const r=await fetch(c.path+'?v=2.0-review',{cache:'force-cache',credentials:'same-origin'});if(!r.ok)throw Error('โหลด Master Artwork ไม่สำเร็จ ('+r.status+')');
  const p=validate(await r.json(),id);if(p.elements.length!==c.count)throw Error('Master Artwork ไม่ครบ');cache.set(id,p);return p;
 }
 function reflow(o,b,a){
  const q=o.brandAnchor;if(!q||!b.h)return;
  // Proportional region with independent aspect-preserving content.
  const bw=b.w*clamp(q.w,0,1),bh=b.h*clamp(q.h,0,1),w=Math.min(bw,bh*a.ratio,b.w,b.h*a.ratio),h=w/a.ratio;
  const ax=q.anchor==='center'?.5:q.x+q.w/2>.65?1:q.x+q.w/2<.35?0:.5;
  const ay=q.y+q.h/2>.65?1:q.y+q.h/2<.35?0:.5;
  o.w=w;o.x=clamp(b.w*q.x+(bw-w)*ax,0,b.w-w);o.y=clamp(b.h*q.y+(bh-h)*ay,0,b.h-h);
 }
 function sizeSpec(){return sizePlacements[selected]||null;}
 function selectedId(){return selected;}
 function barcodeGuides(){return (getMaster(selected)?.nonprintGuides||[]).map(q=>({...q}));}
 function drawGuides(el){
  const p=getMaster(selected);if(!p)return;
  for(const [index,q] of p.nonprintGuides.entries()){
   if(items.some(o=>o.brandPreset===selected&&o.autoBarcodeGuide===index))continue;
   const b=partBox(q.panel,q.part);if(!b.h)continue;
   const x=b.x+q.x*b.w,y=b.y+q.y*b.h,w=q.w*b.w,h=q.h*b.h;
   node('rect',{x,y,width:w,height:h,fill:'none',stroke:'#0896c2','stroke-width':.7,'stroke-dasharray':'3 2','vector-effect':'non-scaling-stroke','pointer-events':'none','data-guide':'brand-barcode'},el);
   const font=Math.min(h*.17,w*.09),t=node('text',{x:x+w/2,y:y+h/2,'text-anchor':'middle','font-size':font,fill:'#0782aa','pointer-events':'none','data-guide':'brand-barcode'},el);t.textContent='BARCODE · DO NOT PRINT';
  }
 }
 async function prepare(p){
  // Decode all assets before changing the user's document. No partial preset placement.
  return Promise.all(p.assets.map(async a=>{
   const vector=a.kind==='svg'?portableVector(a.data):null;if(a.kind==='svg'&&!vector)throw Error('SVG Master ไม่ถูกต้อง');
   const url=vector?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(a.data):a.data;
   const existing=assets.findIndex(x=>x.brandDNA&&x.url===url&&x.ratio===a.ratio);if(existing>=0)return {existing};
   const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||!img.naturalHeight)throw Error('อ่าน Master Artwork ไม่สำเร็จ');
   if(a.kind==='png'&&(img.naturalWidth!==a.rasterPixels[0]||img.naturalHeight!==a.rasterPixels[1]))throw Error('ขนาด Raster Master ไม่ตรงข้อมูล');
   return {asset:{url,img,vector,ratio:a.ratio,brandDNA:true,brandMaster:true,reviewNote:a.reviewNote||''}};
  }));
 }
 function removePreset(){for(let i=items.length-1;i>=0;i--)if(items[i].brandPreset)items.splice(i,1);}
 function selectCustom(sel,previous){
  if(items.some(o=>o.brandPreset)&&!confirm('กลับไป Custom Carton? ลบเฉพาะ Artwork จาก Master เดิม และเก็บขนาด/Artwork ที่เพิ่มเอง')){sel.value=previous;info();return;}
  removePreset();selected='';active=-1;extraSelected.clear();info();redraw();
 }
 async function apply(){
  if(busy)return;const sel=$('brandPreset'),id=sel.value,previous=selected;
  if(!id){selectCustom(sel,previous);return;}
  if(items.some(o=>!o.locked&&!o.brandPreset)&&!confirm('ใช้ Master ใหม่? ระบบจะเปลี่ยนขนาดและลำดับแผง แทนที่ Master เดิม แต่เก็บ Artwork ที่คุณเพิ่มเอง')){sel.value=previous;info();return;}
  busy=true;const serial=++loadSerial;sel.disabled=true;$('brandPack').disabled=true;$('resetBrandPack').disabled=true;$('brandStatus').textContent='กำลังโหลด Master Artwork · '+catalog.find(x=>x.id===id)?.name;
  try{
   const p=await load(id),decoded=await prepare(p);if(serial!==loadSerial)return;
   const [l,w,h]=p.dimensionsMM,shortFirst=p.panelOrder!=='long-first';
   // Source flap depth is reference metadata only. RSC defaults to half the current crease width.
   const fields={len:Math.max(l,w),wid:Math.min(l,w),hei:h,type:'rsc',basis:'crease',depth:'',panelOrder:shortFirst?'short-first':'long-first'},old=Object.fromEntries(Object.keys(fields).map(k=>[k,$(k).value]));
   let nextGeometry;try{for(const [k,v] of Object.entries(fields))$(k).value=v;nextGeometry=geometry();}catch(e){for(const [k,v] of Object.entries(old))$(k).value=v;throw e;}
   g=nextGeometry;
   // Avoid duplicating dozens of library tiles. All preset groups are selectable in Objects list,
   // and normal copy/paste remains available for reuse.
   const mapped=decoded.map((d,i)=>d.existing!==undefined?d.existing:assets.push({...d.asset,name:p.name+' · '+(p.elements.find(e=>e.asset===i)?.name||'Artwork')})-1);
   const placements=p.elements.map(e=>{const o={asset:mapped[e.asset],i:e.panel,part:e.part,x:0,y:0,w:1,brandPreset:p.id,brandAnchor:{...e.placement},brandElement:e.name};reflow(o,partBox(o.i,o.part),assets[o.asset]);return o;});
   removePreset();items.push(...placements);selected=p.id;active=-1;extraSelected.clear();choosePanel(shortFirst?1:0,'wall');$('acceptConversion').checked=false;redraw();info();
   $('status').textContent='โหลด '+p.name+' · '+placements.length+' กลุ่ม Artwork · ไม่รวมภาพสินค้า · ตรวจชื่อรุ่น/จำนวน/ประเทศและขนาดก่อนผลิต';
  }catch(e){sel.value=previous;info();$('status').textContent=e.message;}finally{busy=false;sel.disabled=false;$('brandPack').disabled=false;$('resetBrandPack').disabled=false;}
 }
 function init(){
  // V1 logo-only localStorage must not replace the built-in complete composition.
  try{const v=localStorage.getItem(key);if(v)for(const [id,p] of importPack(JSON.parse(v)))local.set(id,p);}catch{}
  refresh();$('brandPreset').onchange=apply;
  $('resetBrandPack').onclick=async()=>{local.clear();try{localStorage.removeItem(key);}catch{}refresh();if(selected)await apply();};
  $('brandPack').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{
   if(f.size>12000000)throw Error('Master Pack ใหญ่เกิน 12 MB');const raw=JSON.parse(await f.text()),next=importPack(raw);
   for(const [id,p] of next)local.set(id,p);let saved=true;try{localStorage.setItem(key,JSON.stringify({schema:key,presets:[...local.values()]}));}catch{saved=false;}
   refresh();$('brandStatus').textContent='นำเข้า Master V2 แล้ว '+next.size+' แบบ'+(saved?'':' · ใช้เฉพาะ Session นี้');if(selected&&next.has(selected))await apply();
  }catch(err){$('brandStatus').textContent=err.message;}};
 }
 function syncFromItems(){selected=items.find(o=>o.brandPreset)?.brandPreset||'';$('brandPreset').value=selected;info();}
 return {init,reflow,syncFromItems,drawGuides,sizeSpec,selectedId,barcodeGuides};
})();
