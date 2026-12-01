'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const P=require('../assets/vendor/pdf-import/pdf-boxes.js'),K=72/25.4;
const boxPath=([a,b,c,d])=>[['M',a,b],['L',c,b],['L',c,d],['L',a,d],['Z']];
const rgb=[255,0,0,0,255,0,0,0,255,255,255,0,0,255,255,255,0,255];
const opaque=[255,255,255,255,255,255],binary=[255,0,255,255,0,255];
const rgba=alpha=>rgb.flatMap((_,i)=>i%3===0?[...rgb.slice(i,i+3),alpha[i/3]]:[]);
const be=n=>[n>>>24,(n>>>16)&255,(n>>>8)&255,n&255];
const crc=a=>{let n=~0;for(const x of a){n^=x;for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)}return ~n};
const chunk=(name,data)=>{const a=[...name].map(c=>c.charCodeAt(0)).concat(Array.from(data));return [...be(data.length),...a,...be(crc(a))]};
function png(alpha=opaque,density=1000,unit=1){
 const rows=[];for(let y=0;y<2;y++){rows.push(0);for(let x=0;x<3;x++){const i=(y*3+x)*3;rows.push(...rgb.slice(i,i+3),alpha[i/3]);}}
 return Uint8Array.from([137,80,78,71,13,10,26,10,...chunk('IHDR',[...be(3),...be(2),8,6,0,0,0]),...(density?chunk('pHYs',[...be(density),...be(density),unit]):[]),...chunk('IDAT',zlib.deflateSync(Uint8Array.from(rows))),...chunk('IEND',[])]);
}
// Real PNG decoder, mock canvas for aligned 3x2 fixtures only. This does not
// substitute for browser rendering or Illustrator acceptance tests.
let canvasCreated=0;
const canvasDocument={createElement(){canvasCreated++;const c={width:0,height:0};c.getContext=()=>({scale(){},translate(){},drawImage(img,...args){this.img=img;this.args=args},getImageData(){return {data:Uint8Array.from(Array.from({length:c.width*c.height},(_,i)=>this.img.rgba.slice(i%6*4,i%6*4+4)).flat())}}});return c;}};
const W=new Function('PDFLib','StickerAIArt','K','Blob','document',read('assets/sticker-legacy-ai.js')+'\nreturn StickerLegacyAI;')(P,{boxPath},K,Blob,canvasDocument);
const j={qty:7,cap:4,pages:2,w:3,h:2,b:0,dx:3,dy:2,cols:2,gap:1,left:12,top:12,spot:'CutContour',art:[0,0,3,2],path:[['M',0,0],['L',3,0],['L',3,2],['L',0,2],['Z']],rot:false};
const owner=alpha=>({bytes:png(alpha),img:{rgba:rgba(alpha)}});
(async()=>{
 assert.deepEqual(W.pngSize(png()),{w:3,h:2,ppi:25.4});assert.equal(W.pngSize(png(opaque,1000,0)),null);assert.equal(W.pngSize(png(opaque,0)),null);
 const r=await W.pngTile(j,owner(opaque)),a=await W.pngTile(j,owner(binary));
 assert.deepEqual([r.width,r.height,r.rects],[3,2,null]);assert.deepEqual(a.rects,[[0,0,1,2],[2,0,3,2]]);
 assert.equal((await r.pixels.text()).replace(/[%\n]/g,''),Buffer.from(rgb).toString('hex').toUpperCase());
 const before=canvasCreated;await assert.rejects(()=>W.pngTile(j,owner([128,...opaque.slice(1)])),/กึ่งโปร่งใส/);assert.equal(canvasCreated,before);
 const small=await W.pngTile({...j,w:.1,h:.1,art:[0,0,.1,.1]},owner(opaque));assert.equal(small.reduced,true);assert.equal(small.width,2);assert.equal(small.height,2);
 for(const rot of [false,true])for(const qty of [4,3])for(const tile of [r,a]){
  const s=await W.sheet({...j,rot},qty,{raster:tile}).text(),cut=s.split('(Aw-Dicut_100) Ln\n')[1],g=s.split('(Aw-Dicut_100) Ln\n')[0];
  const imgs=[...g.matchAll(/%AI5_BeginRaster\n\[([^\]]+)\] 0 0 3 2 3 2 8 3 0 0 0 0 XI\n([\s\S]*?)%AI5_EndRaster/g)];
  assert.equal(imgs.length,qty);assert.equal((cut.match(/\ns\n/g)||[]).length,qty);assert.ok(!cut.includes('%AI5_BeginRaster'));assert.ok(!cut.includes('W\n'));assert.ok(cut.includes('(CutContour) 0 X\n1 R\n0.25 w'));assert.equal((s.match(/%AI5_BeginLayer/g)||[]).length,2);assert.ok(s.includes('%%Pages: 1'));
  if(tile.rects)assert.ok(g.includes('*u\n')&&g.includes('W\nn\n'));
  for(let i=0;i<imgs.length;i++){const [m0,m1,m2,m3,x,y]=imgs[i][1].trim().split(/\s+/).map(Number),place=(u,v)=>[(j.left+(i%j.cols)*(j.dx+j.gap)+(rot?j.h-v:u))*K,(1000-j.top-Math.floor(i/j.cols)*(j.dy+j.gap)-(rot?u:v))*K];
   for(const [ix,iy,px,py] of [[0,0,0,2],[3,0,3,2],[0,2,0,0],[3,2,3,0]]){const p=place(px,py);assert.ok(Math.hypot(x+m0*ix+m2*iy-p[0],y+m1*ix+m3*iy-p[1])<1e-6);}
  }
 }
 const source=read('assets/sticker.js'),code=source.slice(source.indexOf('async function exportJob('),source.indexOf('for(const type of',source.indexOf('async function exportJob(')));
 const downloads=[],status=[],calls=[],main={},anchor={click(){downloads.push(this.download)},remove(){}},document={querySelector:()=>main,createElement:()=>anchor,body:{append(){}}};
 const run=(i,owner)=>new Function('job','count','document','production','say','$','URL','performance','setTimeout','reviewRequired','update','pageIndex','master','StickerAIArt','StickerLegacyAI','let exporting=false,readingCut=-1,revision=0;\n'+code+'\nreturn exportJob;')(j,(j,i)=>Math.min(j.cap,j.qty-i*j.cap),document,async a=>{calls.push([a.qty,a.pages]);return new Blob(['%PDF-'])},s=>status.push(s),()=>({textContent:'Test.png'}),{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},{now:()=>0},fn=>{fn();return 0},()=>false,()=>{},i,owner,{},W);
 await run(0,owner(opaque))('ai');await run(1,owner(binary))('ai');await run(0,owner([128,...opaque.slice(1)]))('ai');
 assert.match(status.at(-1),/ยังส่ง PNG เป็น AI สอง Layer ไม่ได้/);
 await run(0,owner(opaque))('pdf');
 assert.deepEqual(downloads,['Test_Sheet-001.ai','Test_Sheet-002.ai','Test_PrintCut.pdf']);assert.deepEqual(calls,[[7,2]]);assert.equal(main.inert,false);
 console.log('Recovered raster tile route: pHYs, opaque and binary alpha, rotation, final sheet, no silent PNG fallback. Canvas mocked; Illustrator runtime not tested.');
})().catch(e=>{console.error(e);process.exitCode=1});
