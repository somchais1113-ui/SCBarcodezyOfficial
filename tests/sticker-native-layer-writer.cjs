'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const P=require('../assets/vendor/pdf-import/pdf-boxes.js');
const C=new Function('PDFLib',read('assets/carton-pdf.js')+'\nreturn CartonPDF;')(P);
const {nativeLayerWriter}=require('../rd/native-ai/pdf-native-layers.cjs');
const source=read('assets/sticker.js'),code=source.slice(source.indexOf('function rowsOn('),source.indexOf('async function splitJob'));
const count=(j,i)=>Math.min(j.cap,j.qty-i*j.cap);
const job={qty:4,cap:50,pages:1,cols:2,dx:80,dy:80,w:80,h:80,b:0,gap:2,left:10,top:10,rot:false,art:[0,0,80,80],path:[['M',0,0],['L',80,0],['L',80,80],['L',0,80],['Z']],spot:'CutContour'};
class B{constructor(parts){this.data=parts[0]}}
const make=art=>new Function('PDFLib','master','source','K','sheetMM','count','Blob','say',code+'\nreturn production;')(P,{art},null,72/25.4,1000,count,B,()=>{});
const key=P.PDFName.of;
async function verify(original,expected){
 const result=await nativeLayerWriter(P,C.operations,C.decoded).write(original);
 const input=await P.PDFDocument.load(original),output=await P.PDFDocument.load(result.bytes);
 assert.equal(output.getPageCount(),1);assert.equal(output.getPage(0).getWidth(),input.getPage(0).getWidth());
 assert.equal(C.decoded(output.getPage(0).node.Contents()),C.decoded(input.getPage(0).node.Contents()));
 // Save must preserve the actual print/cut PDF drawing, not replace it with a rendition.
 function streams(doc,page){
  const result=[],seen=new Set();
  function rec(res){const x=res?.lookup(key('XObject'));if(!x)return;for(const k of x.keys()){const s=x.lookup(k);if(seen.has(s))continue;seen.add(s);result.push(Buffer.from(s.getContents()).toString('base64'));rec(s.dict.lookup(key('Resources')))}}
  rec(page.node.Resources());return result.sort();
 }
 assert.deepEqual(streams(output,output.getPage(0)),streams(input,input.getPage(0)));
 const priv=output.getPage(0).node.lookup(key('PieceInfo')).lookup(key('Illustrator')).lookup(key('Private'));
 const blocks=[];for(let i=1;i<=priv.lookup(key('NumBlock')).asNumber();i++)blocks.push(Buffer.from(priv.lookup(key('AIPrivateData'+i)).getContents()));
 const bytes=Buffer.concat(blocks),tag='%AI12_CompressedData';assert.equal(bytes.subarray(0,tag.length).toString(),tag);
 const native=require('node:zlib').inflateSync(bytes.subarray(tag.length)).toString('latin1');assert.equal(native,result.native);
 const layers=[...native.matchAll(/%AI5_BeginLayer\r[\s\S]*?\((Aw-[^)]+)\) Ln\r([\s\S]*?)\rLB\r%AI5_EndLayer--/g)];
 assert.deepEqual(layers.map(x=>x[1]),['Aw-Graphic','Aw-Dicut_100']);
 assert.equal(layers[0][2].includes('CutContour'),false);
 assert.equal((layers[1][2].match(/\(CutContour\) 0 0 XX/g)||[]).length,expected);
 assert.equal(/\rW\r/.test(layers[1][2]),false);
 assert.equal((layers[1][2].match(/\rs\r/g)||[]).length,expected);
 assert.deepEqual(result.counts,{'Aw-Graphic':expected,'Aw-Dicut_100':expected});
 return result.bytes;
}
(async()=>{
 const art=await P.PDFDocument.create();art.addPage([120,120]).drawRectangle({x:10,y:10,width:100,height:100,color:P.cmyk(.8,.4,0,.2)});
 const production=make(await art.save());
 const full=(await production(job)).data;const probe=await verify(full,4);
 await verify((await production({...job,qty:3,rot:true})).data,3);
 await assert.rejects(()=>nativeLayerWriter(P,C.operations,C.decoded).write(new Uint8Array([0])));
 const complex=await P.PDFDocument.create();complex.addPage([120,120]).drawText('Unsupported live text');
 const unsupported=await make(await complex.save())(job);
 await assert.rejects(()=>nativeLayerWriter(P,C.operations,C.decoded).write(unsupported.data),/Unsupported native conversion/);
 if(process.argv[2])fs.writeFileSync(process.argv[2],probe);
 console.log('Native layer writer: generated stable-engine vector output, four and rotated three-up; exact PDF streams preserved; two native layers; no cut clipping paths; unsupported text rejected. Illustrator runtime NOT tested.');
})().catch(e=>{console.error(e);process.exitCode=1});
