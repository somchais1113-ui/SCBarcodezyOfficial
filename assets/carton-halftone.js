/* Separate opt-in dialog; no changes to Product Trace algorithms. */
const CartonHalftone=(()=>{
 const $=id=>document.getElementById(id);
 const defaults={mode:'hybrid',lpi:75,contrast:15,detail:30,angle:45,longMM:100,ink:'black',transparent:true};
 let api,source=null,sourceName='Product',prepared=null,serial=0,timer=0,worker=null,busy=false,returnFocus=null;
 const ids={mode:'htMode',lpi:'htLpi',contrast:'htContrast',detail:'htDetail',angle:'htAngle',longMM:'htSize',ink:'htInk',transparent:'htTransparent'};
 function values(){return Object.fromEntries(Object.entries(ids).map(([k,id])=>[k,k==='transparent'?$(id).checked:$(id).value]));}
 function status(s){$('htStatus').textContent=s;}
 function canvas(c,r){c.width=r.W;c.height=r.H;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.data),r.W,r.H),0,0);}
 function enable(){for(const id of ['htSave','htAdd'])$(id).disabled=!prepared||busy;}
 function ensureWorker(){if(!worker){worker=new Worker('assets/carton-halftone-worker.js?v=1');worker.onmessage=receive;worker.onerror=e=>{serial++;busy=false;enable();status('Halftone worker ทำงานไม่สำเร็จ · '+e.message);worker.terminate();worker=null;};}return worker;}
 function receive(e){const {id,error,result,kind}=e.data;if(id!==serial)return;if(error){busy=false;enable();status(error);return;}if(kind==='preview'){canvas($('htPreview'),result);busy=false;enable();status('Preview · ขนาดพิมพ์ '+result.widthMM.toFixed(1)+' × '+result.heightMM.toFixed(1)+' มม. · ต้นฉบับ '+Math.round(result.originalPPI)+' ppi'+(result.sourcePPI<result.originalPPI-1?' · Working '+Math.round(result.sourcePPI)+' ppi (จำกัด 4 MP)':'')+(result.sourcePPI<300?' · ต่ำกว่า 300 ppi':'')+' · เม็ดจริงตรวจจากไฟล์ Export');return;}finish(result,kind,id).catch(err=>{if(id===serial){busy=false;enable();status(err.message);}});}
 // PNG physical density chunk, since browser Canvas defaults to 96 ppi.
 function density(bytes,ppi){const src=new Uint8Array(bytes),ppm=Math.round(ppi/0.0254),be=n=>[n>>>24,(n>>>16)&255,(n>>>8)&255,n&255];let crc=~0;const payload=[112,72,89,115,...be(ppm),...be(ppm),1];for(const x of payload){crc^=x;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const chunk=Uint8Array.from([...be(9),...payload,...be(~crc)]),parts=[src.subarray(0,8)];let inserted=false;for(let i=8;i+12<=src.length;){const len=new DataView(src.buffer,src.byteOffset+i,4).getUint32(0),end=i+12+len;if(end>src.length)throw Error('PNG encoding failed');const name=String.fromCharCode(...src.subarray(i+4,i+8));if(name!=='pHYs')parts.push(src.subarray(i,end));if(name==='IHDR'){parts.push(chunk);inserted=true;}i=end;}if(!inserted)throw Error('PNG header missing');return new Blob(parts,{type:'image/png'});}
 async function finish(r,kind,id){
  const c=document.createElement('canvas');canvas(c,r);const blob=await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('สร้าง PNG ไม่สำเร็จ')),'image/png'));c.width=c.height=1;const png=density(await blob.arrayBuffer(),r.ppi);
  if(id!==serial||!$('halftoneDialog').open)return;
  if(kind==='save'){const link=document.createElement('a');const url=URL.createObjectURL(png);link.href=url;link.download=sourceName.replace(/\.[^.]+$/,'')+'_'+(r.lpi?r.lpi+'LPI':'Continuous')+'_1200ppi.png';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  else{
   const url=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(png);});const img=new Image();img.src=url;await img.decode();if(id!==serial||!$('halftoneDialog').open)return;
   const target=api.currentTarget();if(!target||r.widthMM>target.b.w+.001||r.heightMM>target.b.h+.001)throw Error('ขนาดภาพเกินแผงที่เลือก · ลดขนาดพิมพ์หรือเลือกแผงใหญ่ขึ้น');
   const asset=api.registerAsset({url,img,vector:null,ratio:r.widthMM/r.heightMM,mmWidth:r.widthMM,name:sourceName.replace(/\.[^.]+$/,'')+' · Halftone',halftone:{lpi:r.lpi,widthMM:r.widthMM,sourcePPI:r.sourcePPI,ppi:r.ppi}});
   api.place(asset,target);$('halftoneDialog').close();if($('traceDialog').open)$('traceDialog').close();
  }
  busy=false;enable();status('สร้าง PNG '+r.W+' × '+r.H+' px · 1200 ppi · ตรวจงานพิมพ์จริงก่อนผลิต');
 }
 function schedule(){clearTimeout(timer);serial++;busy=false;enable();for(const k of ['lpi','contrast','detail'])$(ids[k]+'Value').textContent=$(ids[k]).value;const continuous=$('htMode').value==='continuous';$('htLpi').disabled=continuous;$('htAngle').disabled=continuous;if(!prepared)return;timer=setTimeout(()=>run('preview'),140);}
 function run(kind){if(!prepared)return;clearTimeout(timer);const id=++serial;try{const v=ProductHalftone.settings(values());if(kind==='add'){v.ink='black';v.transparent=true;}// Carton ink mode is authoritative. PNG download may use preview color.
   const ppi=kind==='preview'?Math.min(450,1100*25.4/v.longMM):1200;
   busy=true;enable();status(kind==='preview'?'กำลังสร้าง Preview…':'กำลัง Render ที่ 1200 ppi…');
   // Cancel stale jobs instead of accumulating work on quick slider changes.
   if(worker){worker.terminate();worker=null;}
   ensureWorker().postMessage({id,kind,source:prepared,values:v,ppi});
  }catch(e){busy=false;enable();status(e.message);}}
 function setSource(img,name){serial++;clearTimeout(timer);prepared=null;enable();source=img;sourceName=name||'Product';if(!img)return;
  const sw=img.naturalWidth,sh=img.naturalHeight;if(!sw||!sh||sw*sh>24000000){status('รองรับภาพไม่เกิน 24 MP');return;}
  const scale=Math.min(1,Math.sqrt(4000000/(sw*sh))),w=Math.max(2,Math.round(sw*scale)),h=Math.max(2,Math.round(sh*scale)),c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,w,h);const rgba=ctx.getImageData(0,0,w,h).data;prepared=ProductHalftone.prepare(rgba,w,h,{remove:$('htRemove').checked});prepared.originalLong=Math.max(sw,sh);c.width=c.height=1;$('htOriginal').src=img.src;enable();schedule();}
 async function load(file){if(!file)return;serial++;const id=serial;prepared=null;clearTimeout(timer);if(worker){worker.terminate();worker=null;}busy=false;$('htOriginal').removeAttribute('src');$('htPreview').width=$('htPreview').height=1;enable();if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>15*1024*1024){status('รองรับ PNG/JPG/WebP ไม่เกิน 15 MB');return;}try{const img=new Image(),url=URL.createObjectURL(file);img.src=url;await img.decode();if(id!==serial){URL.revokeObjectURL(url);return;}if(source?.src?.startsWith('blob:'))URL.revokeObjectURL(source.src);setSource(img,file.name);}catch(e){if(id===serial)status('อ่านภาพไม่สำเร็จ · '+e.message);}}
 function open(a,img,name){api=a;returnFocus=document.activeElement;const d=$('halftoneDialog');d.showModal();if(img&&img!==source)setSource(img,name);else if(prepared)schedule();}
 function init(){for(const id of Object.values(ids))$(id).addEventListener('input',schedule);$('htRemove').onchange=()=>{if(source)setSource(source,sourceName);};$('htReset').onclick=()=>{for(const [k,id] of Object.entries(ids)){if(k==='transparent')$(id).checked=defaults[k];else $(id).value=defaults[k];}const changed=!$('htRemove').checked;$('htRemove').checked=true;if(changed&&source)setSource(source,sourceName);else schedule();};
  $('htClose').onclick=()=>$('halftoneDialog').close();$('halftoneDialog').addEventListener('close',()=>{serial++;clearTimeout(timer);if(worker){worker.terminate();worker=null;}busy=false;enable();returnFocus?.focus();});$('htFile').onchange=e=>{load(e.target.files[0]);e.target.value='';};$('htDrop').ondragover=e=>e.preventDefault();$('htDrop').ondrop=e=>{e.preventDefault();load(e.dataTransfer.files[0]);};$('htSave').onclick=()=>run('save');$('htAdd').onclick=()=>run('add');enable();}
 init();return {open};
})();
