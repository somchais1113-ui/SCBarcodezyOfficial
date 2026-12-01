/* SC Product Halftone V0.1 — deterministic single-ink screening, no AI/API. */
const ProductHalftone=(()=>{
 const clamp=x=>Math.min(1,Math.max(0,x));
 function prepare(rgba,w,h,{remove=true}={}){
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||rgba.length!==w*h*4)throw Error('Invalid source');
  const n=w*h,tone=new Float32Array(n),mask=new Uint8Array(n),queue=new Int32Array(n);let head=0,tail=0;
  // Only flood near-white connected background. Existing alpha is respected.
  function flood(i){if(i<0||i>=n||mask[i])return;const p=4*i;if(rgba[p+3]===0||(remove&&Math.min(rgba[p],rgba[p+1],rgba[p+2])>=244)){mask[i]=1;queue[tail++]=i;}}
  for(let x=0;x<w;x++){flood(x);flood((h-1)*w+x);}for(let y=0;y<h;y++){flood(y*w);flood(y*w+w-1);}
  while(head<tail){const i=queue[head++],x=i%w;if(x)flood(i-1);if(x<w-1)flood(i+1);flood(i-w);flood(i+w);}
  for(let i=0;i<n;i++){const p=4*i;const a=rgba[p+3]/255;const dark=1-(.299*rgba[p]+.587*rgba[p+1]+.114*rgba[p+2])/255;tone[i]=mask[i]?0:dark*a;}
  return {w,h,tone,mask};
 }
 function settings(v){const o={mode:v.mode||'hybrid',lpi:Number(v.lpi??75),contrast:Number(v.contrast??15),detail:Number(v.detail??30),angle:Number(v.angle??45),longMM:Number(v.longMM??100),transparent:v.transparent!==false,ink:v.ink==='navy'?'navy':'black'};
  if(!['halftone','hybrid','continuous'].includes(o.mode)||!Number.isFinite(o.lpi)||o.lpi<60||o.lpi>150||!Number.isFinite(o.contrast)||Math.abs(o.contrast)>50||!Number.isFinite(o.detail)||o.detail<0||o.detail>100||![0,15,45,75].includes(o.angle)||!Number.isFinite(o.longMM)||o.longMM<10||o.longMM>300)throw Error('ตรวจค่าการตั้งค่า Halftone');return o;
 }
 function dimensions(source,v,ppi){const o=settings(v),mmPerPixel=o.longMM/Math.max(source.w,source.h),widthMM=source.w*mmPerPixel,heightMM=source.h*mmPerPixel;
  return {widthMM,heightMM,W:Math.max(1,Math.round(widthMM*ppi/25.4)),H:Math.max(1,Math.round(heightMM*ppi/25.4)),ppi,sourcePPI:25.4/mmPerPixel,originalPPI:25.4*(source.originalLong||Math.max(source.w,source.h))/o.longMM};}
 function render(source,v,ppi=1200){
  const o=settings(v),{w,h,tone,mask}=source,{W,H,widthMM,heightMM,sourcePPI,originalPPI}=dimensions(source,o,ppi);
  if(W*H>24000000||Math.max(W,H)>16000)throw Error('ภาพส่งออกเกิน 24 MP · ลดขนาดพิมพ์');
  const result=new Uint8ClampedArray(W*H*4),contrast=1+o.contrast/100,detail=o.detail/100;
  const angle=o.angle*Math.PI/180,cs=Math.cos(angle),sn=Math.sin(angle),pitch=ppi/o.lpi;
  const channel=o.ink==='navy'?[19,36,59]:[0,0,0];
  const sample=(x,y)=>{x=Math.max(0,Math.min(w-1,x));y=Math.max(0,Math.min(h-1,y));const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,i2=Math.min(i+1,w-1),j2=Math.min(j+1,h-1);return (tone[j*w+i]*(1-a)+tone[j*w+i2]*a)*(1-b)+(tone[j2*w+i]*(1-a)+tone[j2*w+i2]*a)*b;};
  const sx=w/W,sy=h/H;
  const strength=(x,y)=>{const base=sample(x,y),blur=(sample(x-1,y)+sample(x+1,y)+sample(x,y-1)+sample(x,y+1))/4;return clamp(Math.pow(base,.88)*contrast+(base-blur)*detail*1.7);};
  // AM clustered-dot screen: one sample per rotated cell. Smoothly changes
  // from ink dots to paper holes above 50% coverage, avoiding a 78% circle cap.
  const cells=new Map();
  function cell(ix,iy){const key=ix+','+iy;if(cells.has(key))return cells.get(key);const u=ix*pitch,v=iy*pitch,x=cs*u-sn*v,y=sn*u+cs*v;
   const d=strength(x*sx-.5,y*sy-.5);cells.set(key,d);return d;}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const X=x+.5,Y=y+.5,px=X*sx-.5,py=Y*sy-.5,i=Math.min(h-1,Math.max(0,Math.round(py)))*w+Math.min(w-1,Math.max(0,Math.round(px))),p=(y*W+x)*4;
   let a=0;
   if(!mask[i]&&tone[i]>0){
    if(o.mode==='continuous')a=strength(px,py);
    else{
     const u=(cs*X+sn*Y)/pitch,z=(-sn*X+cs*Y)/pitch,ix=Math.round(u),iy=Math.round(z),d=cell(ix,iy);
     const dx=Math.abs(u-ix),dy=Math.abs(z-iy);
     const threshold=(Math.cos(2*Math.PI*dx)+Math.cos(2*Math.PI*dy))/2;
     // Clustered AM threshold is monotonic. The approximation is not a calibrated press curve.
     a=d<=0?0:d>=1?1:threshold>Math.cos(Math.PI*d)?1:0;
     if(o.mode==='hybrid'&&detail>0){const t=sample(px,py),near=(sample(px-1,py)+sample(px+1,py)+sample(px,py-1)+sample(px,py+1))/4;
      // Only recover measured dark local differences, not invented contours.
      if(t-near>.025+(1-detail)*.09&&t>.045)a=1;
     }
    }
   }
   if(o.transparent){result[p]=channel[0];result[p+1]=channel[1];result[p+2]=channel[2];result[p+3]=Math.round(a*255);}
   else{result[p]=Math.round(255-(255-channel[0])*a);result[p+1]=Math.round(255-(255-channel[1])*a);result[p+2]=Math.round(255-(255-channel[2])*a);result[p+3]=255;}
  }
  return {data:result,W,H,widthMM,heightMM,sourcePPI,originalPPI,ppi,lpi:o.mode==='continuous'?null:o.lpi};
 }
 return {prepare,settings,dimensions,render};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ProductHalftone;
