'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const P=require('../assets/vendor/pdf-import/pdf-boxes.js');
const multiply=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
// The fixture has no text. PDF.js font/operator-list discovery is stubbed;
// the PDFLib parser, old vector writer and selected-sheet routing are real.
const pdfjs={Util:{transform:multiply},OPS:{setFont:1,showText:2},getDocument:()=>({promise:Promise.resolve({getPage:async()=>({view:[0,0,120,120],getOperatorList:async()=>({fnArray:[],argsArray:[]})})}),destroy:async()=>{}})};
const C=new Function('PDFLib','pdfjsLib',read('assets/carton-pdf.js')+'\nreturn CartonPDF;')(P,pdfjs);
const {StickerAIArt,StickerLegacyAI}=new Function('PDFLib','pdfjsLib','CartonPDF','K','Blob',read('assets/sticker-ai-art.js')+'\n'+read('assets/sticker-legacy-ai.js')+'\nreturn {StickerAIArt,StickerLegacyAI};')(P,pdfjs,C,72/25.4,Blob);
const j={qty:7,cap:4,pages:2,w:50,h:30,b:2,dx:50,dy:30,cols:2,gap:4,left:12,top:12,spot:'CutContour',art:[-2,-2,54,34],path:[['M',0,0],['L',50,0],['L',50,30],['L',0,30],['Z']],rot:false};
const pts=mm=>Number((mm*72/25.4).toFixed(5)),label=([x,y],op)=>pts(x)+' '+pts(1000-y)+' '+op;
(async()=>{
 const d=await P.PDFDocument.create();d.addPage([120,120]).drawRectangle({x:10,y:10,width:100,height:100,color:P.cmyk(.8,.4,0,.2)});const master={art:await d.save()};
 const v=await StickerAIArt.vector(master.art);assert.equal(v.objects.length,1);
 for(const rot of [false,true])for(const qty of [4,3]){
  const s=await StickerLegacyAI.sheet({...j,rot},qty,{v}).text(),cut=s.split('(Aw-Dicut_100) Ln\n')[1],graphic=s.split('(Aw-Dicut_100) Ln\n')[0];
  assert.match(s,/^%!PS-Adobe-3.0 EPSF-3.0/);assert.equal((s.match(/%AI5_BeginLayer/g)||[]).length,2);
  assert.ok(s.includes('%%Pages: 1'));assert.ok(s.includes('%%HiResBoundingBox: 0 0 2834.64567 2834.64567'));
  assert.equal((cut.match(/\ns\n/g)||[]).length,qty);assert.ok(cut.includes('(CutContour) 0 X\n1 R\n0.25 w'));assert.ok(!cut.includes('\nW\n'));assert.ok(!s.includes('%AI5_BeginRaster'));
  const pos=([x,y])=>rot?[42-y,12+x]:[12+x,12+y];
  const closed=corners=>[...corners,corners[0]].map((p,i)=>label(pos(p),i?'L':'m')).join('\n');
  assert.ok(graphic.includes(closed([[-2,-2],[52,-2],[52,32],[-2,32]])+'\nh\nW\nn'));
  assert.ok(cut.includes(closed([[0,0],[50,0],[50,30],[0,30]])+'\ns\n'));
 }
 const curve=await StickerLegacyAI.sheet({...j,path:[['M',0,0],['L',50,0],['C',50,30,0,30,0,0],['Z']]},1,{v}).text();
 assert.match(curve.split('(Aw-Dicut_100) Ln\n')[1],/ C\ns\n/);
 const source=read('assets/sticker.js'),code=source.slice(source.indexOf('async function exportJob('),source.indexOf('for(const type of',source.indexOf('async function exportJob(')));
 const downloads=[],status=[],calls=[],main={},anchor={click(){downloads.push(this.download)},remove(){}},document={querySelector:()=>main,createElement:()=>anchor,body:{append(){}}};
 const run=(i,owner,parser=StickerAIArt)=>new Function('job','count','document','production','say','$','URL','performance','setTimeout','reviewRequired','update','pageIndex','master','StickerAIArt','StickerLegacyAI','let exporting=false,readingCut=-1,revision=0;\n'+code+'\nreturn exportJob;')(j,(j,i)=>Math.min(j.cap,j.qty-i*j.cap),document,async a=>{calls.push([a.qty,a.pages]);return new Blob(['%PDF-'])},s=>status.push(s),()=>({textContent:'Test.ai'}),{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},{now:()=>0},fn=>{fn();return 0},()=>false,()=>{},i,owner,parser,StickerLegacyAI);
 await run(0,master)('ai');await run(1,master)('ai');await run(1,{})('ai');await run(0,master,{vector:async()=>{throw Error('unsupported')}})('ai');await run(0,master)('pdf');await run(2,master)('ai');
 assert.deepEqual(downloads,['Test_Sheet-001.ai','Test_Sheet-002.ai','Test_Sheet-002_PDF-Compatible.ai','Test_Sheet-001_PDF-Compatible.ai','Test_PrintCut.pdf']);
 assert.deepEqual(calls,[[3,1],[4,1],[7,2]]);assert.equal(main.inert,false);assert.match(status.at(-1),/ไม่พบแผ่นที่เลือก/);
 console.log('Legacy vector route, two layers, rotation, crop, final sheet and explicit PDF-compatible fallback passed. Illustrator runtime not tested.');
})().catch(e=>{console.error(e);process.exitCode=1});
