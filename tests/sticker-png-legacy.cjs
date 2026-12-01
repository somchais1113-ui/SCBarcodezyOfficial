'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const P=require('../assets/vendor/pdf-import/pdf-boxes.js');
const K=72/25.4,boxPath=([a,b,c,d])=>[['M',a,b],['L',c,b],['L',c,d],['L',a,d],['Z']];
const W=new Function('PDFLib','StickerAIArt','K','Blob',read('assets/sticker-legacy-ai.js')+'\nreturn StickerLegacyAI;')(P,{boxPath},K,Blob);
const be=n=>[n>>>24,(n>>>16)&255,(n>>>8)&255,n&255],crc=a=>{let n=~0;for(const x of a){n^=x;for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)}return ~n};
const chunk=(name,data)=>{const a=[...name].map(c=>c.charCodeAt(0)).concat(Array.from(data));return [...be(data.length),...a,...be(crc(a))]};
const rgb=[255,0,0,0,255,0,0,0,255,255,255,0,0,255,255,255,0,255];
function png(alpha=false,transparent=false,profile=false){const rows=[];for(let y=0;y<2;y++){rows.push(0);for(let x=0;x<3;x++){let i=(y*3+x)*3;rows.push(...rgb.slice(i,i+3));if(alpha)rows.push(transparent&&i===0?0:255)}}return Uint8Array.from([137,80,78,71,13,10,26,10,...chunk('IHDR',[...be(3),...be(2),8,alpha?6:2,0,0,0]),...(profile?chunk('iCCP',[0]):[]),...chunk('IDAT',zlib.deflateSync(Uint8Array.from(rows))),...chunk('IEND',[])])}
const j={qty:7,cap:4,pages:2,w:50,h:30,b:2,dx:50,dy:30,cols:2,gap:4,left:12,top:12,spot:'CutContour',art:[-2,-2,54,34],path:[['M',0,0],['L',50,0],['L',50,30],['L',0,30],['Z']],rot:false};
(async()=>{
 const r=await W.png(png()),a=await W.png(png(true)),expected=Buffer.from(rgb).toString('hex').toUpperCase();
 assert.equal(r.hex.replace(/[%\n]/g,''),expected);assert.equal(r.hex,a.hex);assert.equal(r.width,3);assert.equal(r.height,2);
 await assert.rejects(()=>W.png(png(true,true)),/Alpha Channel/);await assert.rejects(()=>W.png(png(false,false,true)),/Color Profile/);
 for(const rot of [false,true])for(const qty of [4,3]){
  const s=await W.sheet({...j,rot},qty,{raster:r}).text(),cut=s.split('(Aw-Dicut_100) Ln\n')[1],g=s.split('(Aw-Dicut_100) Ln\n')[0];
  const imgs=[...g.matchAll(/%AI5_BeginRaster\n\[ ([^\]]+) \] 0 0 3 2 3 2 8 3 0 0 0 0 XI\n([\s\S]*?)%AI5_EndRaster/g)];
  assert.equal(imgs.length,qty);assert.equal((cut.match(/\ns\n/g)||[]).length,qty);
  assert.ok(!cut.includes('%AI5_BeginRaster'));assert.ok(cut.includes('(CutContour) 0 X\n1 R\n0.25 w'));
  assert.equal((s.match(/%AI5_BeginLayer/g)||[]).length,2);assert.ok(s.includes('%%Pages: 1'));assert.ok(s.includes('%%HiResBoundingBox: 0 0 2834.64567 2834.64567'));
  for(let i=0;i<imgs.length;i++){const [m0,m1,m2,m3,x,y]=imgs[i][1].trim().split(/\s+/).map(Number);
   const place=(u,v)=>[(j.left+(i%j.cols)*(j.dx+j.gap)+(rot?j.h-v:u))*K,(1000-j.top-Math.floor(i/j.cols)*(j.dy+j.gap)-(rot?u:v))*K];
   const [l,t,w,h]=j.art;for(const [ix,iy,px,py] of [[0,0,l,t+h],[3,0,l+w,t+h],[0,2,l,t],[3,2,l+w,t]]){const p=place(px,py);assert.ok(Math.hypot(x+m0*ix+m2*iy-p[0],y+m1*ix+m3*iy-p[1])<1e-6);}
   assert.equal(imgs[i][2].replace(/[%\n]/g,''),expected);
  }
 }
 const source=read('assets/sticker.js'),code=source.slice(source.indexOf('async function exportJob('),source.indexOf('for(const type of',source.indexOf('async function exportJob(')));
 const downloads=[],status=[],calls=[],main={},anchor={click(){downloads.push(this.download)},remove(){}},document={querySelector:()=>main,createElement:()=>anchor,body:{append(){}}};
 const run=(i,owner)=>new Function('job','count','document','production','say','$','URL','performance','setTimeout','reviewRequired','update','pageIndex','master','StickerAIArt','StickerLegacyAI','let exporting=false,readingCut=-1,revision=0;\n'+code+'\nreturn exportJob;')(j,(j,i)=>Math.min(j.cap,j.qty-i*j.cap),document,async a=>{calls.push([a.qty,a.pages]);return new Blob(['%PDF-'])},s=>status.push(s),()=>({textContent:'Test.png'}),{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},{now:()=>0},fn=>{fn();return 0},()=>false,()=>{},i,owner,{},W);
 await run(0,{bytes:png()})('ai');await run(1,{bytes:png(true)})('ai');await run(1,{bytes:png(true,true)})('ai');await run(0,{bytes:png()})('pdf');
 assert.deepEqual(downloads,['Test_Sheet-001.ai','Test_Sheet-002.ai','Test_Sheet-002_PDF-Compatible.ai','Test_PrintCut.pdf']);assert.deepEqual(calls,[[3,1],[7,2]]);
 assert.equal(main.inert,false);console.log('Opaque PNG: exact RGB bytes, four image corners, rotation, single sheet and separate CutContour. Transparent PNG fallback. Illustrator runtime not tested.');
})().catch(e=>{console.error(e);process.exitCode=1});
