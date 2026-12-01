/* Built-in approved brand assets, with optional browser-local pack override. */
const CartonBrandDNA=(()=>{
 const key='sc-carton-brand-dna-v1';
 const known=['quantum','elephant','kioku','elfen-glow','elfen-luna'];
 let pack=null,source='built-in',busy=false,selected='';
 const defaults=()=>validate(CartonBuiltinBrandDNA);
 const $=id=>document.getElementById(id);
 function validate(o){
  if(o?.schema!==key||!Array.isArray(o.presets)||o.presets.length!==5)throw Error('รูปแบบ Brand DNA Pack ไม่ถูกต้อง');
  const ids=new Set();
  for(const p of o.presets){
   if(!known.includes(p.id)||ids.has(p.id)||typeof p.name!=='string'||p.name.length>100||!Array.isArray(p.dimensionsMM)||p.dimensionsMM.length!==3||p.dimensionsMM.some(n=>!Number.isFinite(n)||n<1||n>2500)||!['long-first','short-first','source-first-short'].includes(p.panelOrder)||!Number.isFinite(p.sourceFlapDepthMM)||p.sourceFlapDepthMM<1||p.sourceFlapDepthMM>2000)throw Error('Preset ไม่ถูกต้อง');ids.add(p.id);
   const a=p.logo,q=a?.placement;
   if(typeof a?.svg!=='string'||a.svg.length>300000||!portableVector(a.svg)||!Number.isFinite(a.ratio)||a.ratio<=0||!q||![q.x,q.y,q.w,q.h].every(Number.isFinite)||q.w<=0||q.h<=0||q.w>1||q.h>1||Math.abs(q.x)>1||Math.abs(q.y)>1||!['center','top-left'].includes(q.anchor))throw Error('Logo ไม่ใช่ Portable Vector ที่รองรับ');
  }return o;
 }
 function refresh(){const sel=$('brandPreset');sel.replaceChildren(new Option('Custom / ไม่ใช้ Brand Preset',''),...(pack?.presets||[]).map(p=>new Option(p.name,p.id)));sel.value=selected;$('brandStatus').textContent=pack?'พร้อมใช้ '+pack.presets.length+' Brand Presets · '+(source==='built-in'?'Built-in Library':'Local Pack')+' · เลือกแบรนด์เพื่อโหลดอัตโนมัติ':'Brand Library โหลดไม่สำเร็จ · สามารถ Import Pack สำรองได้';}
 function info(){const p=pack?.presets.find(p=>p.id===$('brandPreset').value);$('brandStatus').textContent=p?p.dimensionsMM.join(' × ')+' mm · '+p.ink+' · '+(p.designDNA?.warning||'V1: Original logo + ขนาดอ้างอิง + layout rules; ยังไม่สร้างกราฟิกอื่นอัตโนมัติ'):'Custom Carton';}
 function reflow(o,b,a){
  const q=o.brandAnchor;if(!q)return;const w=Math.min(b.w*q.w,b.h*q.h*a.ratio,b.w,b.h*a.ratio);o.w=w;
  o.x=q.anchor==='center'?(b.w-w)/2:Math.max(0,b.w*q.x);o.y=Math.max(0,b.h*q.y);
 }
 async function apply(){
  if(busy)return;
  const sel=$('brandPreset'),p=pack?.presets.find(p=>p.id===sel.value),previous=selected;
  if(!p){if(items.some(o=>o.brandPreset)&&!confirm('กลับไป Custom Carton? ลบเฉพาะองค์ประกอบจาก Brand Preset และคงขนาด/Artwork ที่เพิ่มเองไว้')){sel.value=previous;info();return;}for(let i=items.length-1;i>=0;i--)if(items[i].brandPreset)items.splice(i,1);selected='';active=-1;extraSelected.clear();info();redraw();return;}
  if(items.some(o=>!o.locked&&!o.brandPreset)&&!confirm('ใช้ Brand Preset ใหม่? ระบบจะเปลี่ยนขนาด/ลำดับแผง และแทนที่เฉพาะโลโก้จาก Preset เดิม โดยเก็บ Artwork ที่เพิ่มเองไว้')){sel.value=previous;info();return;}
  busy=true;sel.disabled=true;$('brandPack').disabled=true;$('resetBrandPack').disabled=true;info();
  try{
   const v=portableVector(p.logo.svg);if(!v)throw Error('Original Logo ไม่ผ่านการตรวจ SVG');const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(p.logo.svg),img=new Image();img.src=url;await img.decode();
   const [l,w,h]=p.dimensionsMM,shortFirst=p.panelOrder!=='long-first';
   // Canonical geometry uses long >= wide. Glow source lists short first.
   const fields={len:Math.max(l,w),wid:Math.min(l,w),hei:h,type:'rsc',basis:'crease',depth:p.sourceFlapDepthMM,panelOrder:shortFirst?'short-first':'long-first'},old=Object.fromEntries(Object.keys(fields).map(k=>[k,$(k).value]));
   try{for(const [k,v] of Object.entries(fields))$(k).value=v;g=geometry();}catch(e){for(const [k,v] of Object.entries(old))$(k).value=v;throw e;}
   for(let i=items.length-1;i>=0;i--)if(items[i].brandPreset)items.splice(i,1);
   let id=assets.findIndex(a=>a.brandDNA&&a.url===url&&a.ratio===p.logo.ratio);if(id<0)id=registerAsset({name:p.name+' · Original logo',url,img,vector:v,ratio:p.logo.ratio,brandDNA:true});
   for(let i=0;i<4;i++){
    const b=partBox(i,'wall'),q={...p.logo.placement};
    // Reference shows equal logos on the four Elfen panels; use a nominal
    // fixed size limited by each panel, rather than stretching the artwork.
    const nominal=p.id==='kioku'?g.l:(shortFirst?g.w:g.l);
    q.w=Math.min(.85,q.w*nominal/b.w);const o={asset:id,i,part:'wall',x:0,y:0,w:1,brandPreset:p.id,brandAnchor:q};reflow(o,b,assets[id]);items.push(o);
   }
   selected=p.id;active=-1;extraSelected.clear();choosePanel(shortFirst?1:0,'wall');$('acceptConversion').checked=false;redraw();
   $('status').textContent='โหลด Original Logo '+p.name+' ครบ 4 ผนัง · ขนาดแก้ไขได้ · ตรวจข้อมูลและเติม Graphic Elements ตามต้นฉบับก่อนผลิต';
   if(p.id==='elfen-glow')$('brandStatus').textContent+=' · ขนาดใน UI เรียงยาวก่อน 175 × 155 × 120 แต่แผงเริ่ม 155 mm ตามต้นฉบับ';
  }catch(e){sel.value=previous;info();$('status').textContent=e.message;}finally{busy=false;sel.disabled=false;$('brandPack').disabled=false;$('resetBrandPack').disabled=false;}
 }
 function init(){
  try{pack=defaults();}catch(e){$('status').textContent=e.message;}
  try{const v=localStorage.getItem(key);if(v){pack=validate(JSON.parse(v));source='local';}}catch{}
  refresh();$('brandPreset').onchange=apply;
  $('resetBrandPack').onclick=()=>{try{pack=defaults();source='built-in';try{localStorage.removeItem(key);}catch{}refresh();$('brandStatus').textContent+=' · เลือก Preset เพื่อใช้ชุดโลโก้ Built-in';}catch(e){$('brandStatus').textContent=e.message;}};
  $('brandPack').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>2000000)throw Error('Pack ใหญ่เกิน 2 MB');pack=validate(JSON.parse(await f.text()));source='local';let saved=true;try{localStorage.setItem(key,JSON.stringify(pack));}catch{saved=false;}refresh();if(!saved)$('brandStatus').textContent+=' · Storage เต็ม: ใช้ได้เฉพาะ Session นี้';}catch(err){$('brandStatus').textContent=err.message;}};
 }
 function syncFromItems(){selected=items.find(o=>o.brandPreset)?.brandPreset||'';$('brandPreset').value=selected;info();}
 return {init,reflow,syncFromItems};
})();
