'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../assets/sticker.js'),'utf8');
const code=source.slice(source.indexOf('async function exportJob('),source.indexOf('for(const type of',source.indexOf('async function exportJob(')));
const count=(j,i)=>Math.min(j.cap,j.qty-i*j.cap);
const job={qty:1225,cap:50,pages:25};
const calls=[],downloads=[],status=[];
const blob={size:100,slice(){return this}};
const main={},anchor={click(){downloads.push(this.download)},remove(){}};
const document={querySelector:()=>main,createElement:()=>anchor,body:{append(){}}};
const make=(i)=>new Function('job','count','document','production','say','$','URL','performance','setTimeout','reviewRequired','update','pageIndex','master','let exporting=false,readingCut=-1,revision=0;\n'+code+'\nreturn exportJob;')(job,count,document,async j=>{calls.push({...j});return blob},s=>status.push(s),()=>({textContent:'Aurora.ai'}),{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},{now:()=>0},fn=>{fn();return 0},()=>false,()=>{},i,{});
(async()=>{
await make(0)('ai');await make(12)('ai');await make(24)('ai');await make(0)('pdf');await make(25)('ai');
assert.deepEqual(calls.map(j=>[j.qty,j.pages]),[[50,1],[50,1],[25,1],[1225,25]]);
assert.deepEqual(downloads,['Aurora_Sheet-001_PDF-Compatible.ai','Aurora_Sheet-013_PDF-Compatible.ai','Aurora_Sheet-025_PDF-Compatible.ai','Aurora_PrintCut.pdf']);
assert.deepEqual(job,{qty:1225,cap:50,pages:25});
assert.equal(main.inert,false);assert.match(status.at(-1),/ไม่พบแผ่นที่เลือก/);
console.log('AI single-sheet export contract passed; PDF still all sheets.');
})().catch(e=>{console.error(e);process.exitCode=1});
