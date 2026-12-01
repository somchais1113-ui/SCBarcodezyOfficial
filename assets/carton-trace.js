/* Local product contour tracing. No external requests. */
const CartonTrace=(()=>{
 const $=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
 function simplify(points,epsilon){if(points.length<3)return points;const keep=new Uint8Array(points.length);keep[0]=keep[points.length-1]=1;const todo=[[0,points.length-1]];while(todo.length){const [a,b]=todo.pop(),p=points[a],q=points[b],dx=q[0]-p[0],dy=q[1]-p[1],d=dx*dx+dy*dy;let max=epsilon*epsilon,k=-1;for(let i=a+1;i<b;i++){const v=points[i],t=d?Math.max(0,Math.min(1,((v[0]-p[0])*dx+(v[1]-p[1])*dy)/d)):0,ds=(v[0]-p[0]-t*dx)**2+(v[1]-p[1]-t*dy)**2;if(ds>max){max=ds;k=i;}}if(k>=0){keep[k]=1;todo.push([a,k],[k,b]);}}return points.filter((_,i)=>keep[i]);}
 function trace(source,mode,threshold,stroke){
  const scale=Math.min(1,640/Math.max(source.naturalWidth,source.naturalHeight)),w=Math.max(1,Math.round(source.naturalWidth*scale)),h=Math.max(1,Math.round(source.naturalHeight*scale));if(w<4||h<4)throw Error('ภาพเล็กเกินไป');
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,0,0,w,h);const rgba=ctx.getImageData(0,0,w,h).data,n=w*h,gray=new Float32Array(n),mask=new Uint8Array(n),bg=new Uint8Array(n),queue=new Int32Array(n),border=[];
  for(let x=0;x<w;x++)border.push(x,(h-1)*w+x);for(let y=1;y<h-1;y++)border.push(y*w,y*w+w-1);
  const med=c=>{const a=border.filter(i=>rgba[4*i+3]>64).map(i=>rgba[i*4+c]).sort((a,b)=>a-b);return a.length?a[Math.floor(a.length/2)]:255;};const br=med(0),bgc=med(1),bb=med(2),transparent=border.filter(i=>rgba[4*i+3]<32).length>border.length*.4;let head=0,tail=0;
  function flood(i){if(i<0||i>=n||bg[i])return;const p=i*4,alpha=rgba[p+3];if(alpha<32||(!transparent&&Math.hypot(rgba[p]-br,rgba[p+1]-bgc,rgba[p+2]-bb)/Math.sqrt(3)<threshold)){bg[i]=1;queue[tail++]=i;}}
  for(const i of border)flood(i);while(head<tail){const i=queue[head++],x=i%w;if(x)flood(i-1);if(x<w-1)flood(i+1);flood(i-w);flood(i+w);}
  // Reject tiny isolated foreground components; retain genuine disconnected parts.
  const seen=new Uint8Array(n);let count=0,minx=w,miny=h,maxx=0,maxy=0;
  for(let i=0;i<n;i++){const p=i*4,a=rgba[p+3]/255;gray[i]=(rgba[p]*.299+rgba[p+1]*.587+rgba[p+2]*.114)*a+255*(1-a);if(bg[i]||seen[i]||rgba[p+3]<32)continue;head=0;tail=0;seen[i]=1;queue[tail++]=i;while(head<tail){const j=queue[head++],x=j%w;for(const k of [x?j-1:-1,x<w-1?j+1:-1,j-w,j+w])if(k>=0&&k<n&&!seen[k]&&!bg[k]&&rgba[4*k+3]>=32){seen[k]=1;queue[tail++]=k;}}if(tail<Math.max(5,n*.00015))continue;for(let q=0;q<tail;q++){const j=queue[q],x=j%w,y=(j/w)|0;mask[j]=1;count++;minx=Math.min(minx,x);miny=Math.min(miny,y);maxx=Math.max(maxx,x+1);maxy=Math.max(maxy,y+1);}}
  if(!count||count>n*.985)throw Error('แยกสินค้าไม่สำเร็จ ลองปรับความไว หรือใช้ภาพพื้นหลังเรียบ');
  const edges=new Map(),stride=w+1;function edge(a,b){if(!edges.has(a))edges.set(a,[]);edges.get(a).push(b);}function point(i){return [i%stride,Math.floor(i/stride)];}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!mask[i])continue;const a=y*stride+x;if(!y||!mask[i-w])edge(a,a+1);if(x===w-1||!mask[i+1])edge(a+1,a+1+stride);if(y===h-1||!mask[i+w])edge(a+1+stride,a+stride);if(!x||!mask[i-1])edge(a+stride,a);}
  const paths=[];function dpath(p,close=false){return 'M'+p.map(v=>v.map(x=>+x.toFixed(2)).join(' ')).join('L')+(close?'Z':'');}const epsilon=mode==='detail'?.7:mode==='outline'?1.7:1.25;
  while(edges.size){const start=edges.keys().next().value;let i=start,points=[point(i)],limit=0;do{const e=edges.get(i);if(!e?.length)break;const j=e.pop();if(!e.length)edges.delete(i);i=j;points.push(point(i));}while(i!==start&&++limit<4*n);if(points.length>=7&&i===start){const p=simplify(points,epsilon);if(p.length>=4)paths.push(dpath(p,true));}}
  if(mode!=='outline'){
   // Sobel edge detection with directional non-maximum suppression, then connect surviving pixels into simplified polylines.
   const mag=new Float32Array(n),dir=new Uint8Array(n),line=new Uint8Array(n),cut=mode==='detail'?Math.max(45,threshold*2):Math.max(75,threshold*3.4);
   for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){const i=y*w+x;if(!mask[i]||!mask[i-2]||!mask[i+2]||!mask[i-2*w]||!mask[i+2*w])continue;const gx=gray[i-w+1]+2*gray[i+1]+gray[i+w+1]-gray[i-w-1]-2*gray[i-1]-gray[i+w-1],gy=gray[i+w-1]+2*gray[i+w]+gray[i+w+1]-gray[i-w-1]-2*gray[i-w]-gray[i-w+1];mag[i]=Math.hypot(gx,gy);dir[i]=((Math.round(Math.atan2(gy,gx)*4/Math.PI)%4)+4)%4;}
   const steps=[1,w+1,w,w-1];for(let i=w+1;i<n-w-1;i++){const v=mag[i],d=steps[dir[i]];if(v>=cut&&v>=mag[i-d]&&v>mag[i+d])line[i]=1;}
   const neighbors=i=>{const x=i%w,y=(i/w)|0,out=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if((dx||dy)&&x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h&&line[i+dy*w+dx])out.push(i+dy*w+dx);return out;};
   const minLen=mode==='detail'?7:Math.max(12,Math.max(w,h)*.025);function walk(i){let points=[];while(line[i]){points.push([i%w+.5,Math.floor(i/w)+.5]);line[i]=0;const next=neighbors(i);if(!next.length)break;i=next[0];}if(points.length>=minLen)paths.push(dpath(simplify(points,epsilon)));}
   for(let i=0;i<n;i++)if(line[i]&&neighbors(i).length<=1)walk(i);for(let i=0;i<n;i++)if(line[i])walk(i);
  }
  if(!paths.length)throw Error('ไม่พบเส้นที่ใช้ได้');const extent=Math.max(maxx-minx,maxy-miny),sw=stroke*extent/100,pad=Math.max(2,sw);const vw=maxx-minx+pad*2,vh=maxy-miny+pad*2,svg=document.createElementNS(ns,'svg');svg.setAttribute('xmlns',ns);svg.setAttribute('viewBox',`${minx-pad} ${miny-pad} ${vw} ${vh}`);svg.setAttribute('width',vw);svg.setAttribute('height',vh);const path=document.createElementNS(ns,'path');path.setAttribute('d',paths.join(' '));path.setAttribute('fill','none');path.setAttribute('stroke','black');path.setAttribute('stroke-width',sw);path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);return {svg,ratio:vw/vh,count:paths.length,mmWidth:100*vw/Math.max(vw,vh)};
 }
 function init(api){let source=null,result=null,serial=0;const dialog=$('traceDialog'),preview=$('traceResult');
  const structured=CartonStructured.editor(refresh,async sample=>{const id=++serial;source=null;result=null;$('traceOriginal').removeAttribute('src');structured.reset(null);refresh();try{const img=new Image();img.src=sample.url;await img.decode();if(id!==serial)return;source=img;$('traceOriginal').src=sample.url;structured.reset(img,sample.parts);$('traceMode').value='structured';refresh();if(sample.auto)structured.autoSuggest();}catch(e){$('traceStatus').textContent=e.message;}});
  const penCache=new WeakMap();
  let sourceName='';
  function penTrace(image){
    if(!penCache.has(image))penCache.set(image,PenOutline.analyse(image));
    const width=$('penLength').valueAsNumber;
    const drawing=PenOutline.draw(penCache.get(image),width,$('penWeight').valueAsNumber,$('penGap').valueAsNumber,$('inkMode').value);
    const svg=new DOMParser().parseFromString(drawing.svg,'image/svg+xml').documentElement;
    return {pen:true,svg,ratio:width/drawing.height,mmWidth:width,count:drawing.paths.length,name:sourceName||'Pen Outline'};
  }
  function savePen(result){
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(result.svg)],{type:'image/svg+xml'}));
    link.download=result.name.replace(/\.[^.]+$/,'')+'_'+result.mmWidth+'mm.svg';
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  }
  function refresh(){result=null;$('traceAdd').disabled=true;$('structureSVG').disabled=true;$('traceThresholdValue').value=$('traceThreshold').value;const isStructured=$('traceMode').value==='structured';structured.setMode(isStructured);const pen=$('traceMode').value==='pen';
    $('penSettings').hidden=!pen;$('traceThreshold').closest('label').hidden=pen;$('traceStroke').closest('label').hidden=pen;
    $('structureSVG').hidden=!pen&&!isStructured;
    if(!source)$('traceStatus').textContent='วางหรือเลือกภาพเพื่อเริ่มประมวลผล';$('traceThreshold').disabled=isStructured;if(!source){preview.replaceChildren();$('structureOverlay').replaceChildren();return;}try{if(!pen&&(!$('traceStroke').validity.valid||!$('traceStroke').value))throw Error('ตรวจความหนาเส้น');result=pen?penTrace(source):isStructured?structured.refresh():trace(source,$('traceMode').value,+$('traceThreshold').value,+$('traceStroke').value);preview.replaceChildren((result.display||result.svg).cloneNode(true));$('traceStatus').textContent=result.count+' เส้น · '+(pen?result.mmWidth+' × '+Number((result.mmWidth/result.ratio).toFixed(2))+' มม. · ตรวจเส้นก่อนเพิ่มลงกล่อง':isStructured?'เส้นรอบนอกล็อกกับภาพต้นฉบับ · ตรวจรอยต่อก่อนใช้':'ตรวจรูปทรงก่อนเพิ่มลงกล่อง');$('traceAdd').disabled=result.allowed===false;$('structureSVG').disabled=result.allowed===false;}catch(e){preview.replaceChildren();$('structureOverlay').replaceChildren();$('traceStatus').textContent=e.message;}}
  async function load(file){if(!file)return;sourceName=file.name;const id=++serial;source=null;result=null;$('traceOriginal').removeAttribute('src');structured.reset(null);refresh();try{if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('รองรับ PNG JPG WebP');if(file.size>15*1024*1024)throw Error('ภาพไม่เกิน 15 MB');const url=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(file);}),img=new Image();img.src=url;await img.decode();if(id!==serial)return;if(img.naturalWidth*img.naturalHeight>24000000)throw Error('ภาพไม่เกิน 24 MP');source=img;$('traceOriginal').src=url;structured.reset(img);refresh();}catch(e){if(id===serial)$('traceStatus').textContent=e.message;}}
  $('openHalftone').onclick=()=>{CartonHalftone.open(api,source,sourceName);};$('openTrace').onclick=()=>{dialog.showModal();refresh();};$('closeTrace').onclick=()=>dialog.close();$('traceFile').onchange=e=>{load(e.target.files[0]);e.target.value='';};$('traceDrop').ondragover=e=>e.preventDefault();$('traceDrop').ondrop=e=>{e.preventDefault();load(e.dataTransfer.files[0]);};for(const id of ['penLength','penWeight','penGap'])$(id).oninput=refresh;for(const id of ['traceMode','traceThreshold','traceStroke'])$(id).onchange=refresh;$('traceThreshold').oninput=()=>{$('traceThresholdValue').value=$('traceThreshold').value;};$('structureSVG').onclick=()=>{if(result?.pen){savePen(result);return;}if(result?.structured&&result.allowed)structured.saveSVG(result);};
  $('traceAdd').onclick=async()=>{if(!result||result.allowed===false)return;const r=result;
    if(r.pen){const target=api.currentTarget();if(!target||r.mmWidth>target.b.w+.001||r.mmWidth/r.ratio>target.b.h+.001){$('traceStatus').textContent='ความยาวที่เลือกวางบนแผงนี้ไม่ได้ กรุณาลดความยาวพิมพ์หรือเลือกแผงที่ใหญ่ขึ้น';return;}}
    const vector=r.svg.cloneNode(true),url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(vector)),img=new Image();img.src=url;$('traceAdd').disabled=true;try{await img.decode();if(result!==r||!dialog.open)return;const asset={url,img,vector,ratio:r.ratio,mmWidth:r.mmWidth,name:r.pen?r.name:r.structured?'Technical Outline':'Product Trace',traced:true};const id=api.registerAsset(asset);const target=api.currentTarget();if(target)api.place(id,target);dialog.close();}catch(e){$('traceStatus').textContent=e.message;refresh();}};
 }
 return {init,trace};
})();
