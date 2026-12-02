'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const js=read('assets/carton.js'),dna=read('assets/carton-brand-dna.js');
const geom=js.slice(js.indexOf('function geometry(){'),js.indexOf('function node('));
const part=js.slice(js.indexOf('function partBox('),js.indexOf('function currentTarget('));
const fields=Object.fromEntries(Object.entries({"len":500,"wid":300,"hei":400,"thick":3,"glue":35,"slot":6,"depth":"","band":48,"basis":"crease","type":"rsc","panelOrder":"long-first"}).map(([k,v])=>[k,{value:String(v)}]));
const $=id=>fields[id],num=id=>Number($(id).value),set=(k,v)=>fields[k].value=String(v);
const geometry=new Function('$','num','document',geom+'\nreturn geometry;')($,num,{querySelectorAll:()=>[]});
function check(l,w,h,f,top=f){const g=geometry();assert.deepEqual([g.l,g.w,g.h,g.f,g.top,g.height],[l,w,h,f,top,h+f+top]);const box=new Function('g',part+'\nreturn partBox;')(g);for(let i=0;i<4;i++){assert.equal(box(i,'top').h,top);assert.equal(box(i,'bottom').h,f);assert.equal(box(i,'wall').h,h);}return g;}
check(500,300,400,150);set('wid',400);check(500,400,400,200);set('wid',250);check(500,250,400,125);set('hei',450);check(500,250,450,125);set('panelOrder','short-first');check(500,250,450,125);set('basis','inner');check(503,253,453,126.5);set('basis','outer');check(497,247,447,123.5);set('type','open');check(497,247,447,123.5,0);set('type','rsc');set('depth',100);check(497,247,447,100);set('depth','');check(497,247,447,123.5);
for(const id of ["quantum","elephant","kioku","elfen-glow","elfen-luna"]){const p=JSON.parse(read('assets/carton-brands/'+id+'.json'));const [l,w,h]=p.dimensionsMM;set('basis','crease');set('len',Math.max(l,w));set('wid',Math.min(l,w));set('hei',h);set('panelOrder',p.panelOrder==='long-first'?'long-first':'short-first');check(Math.max(l,w),Math.min(l,w),h,Math.min(l,w)/2);}
assert.ok(dna.includes("basis:'crease',depth:''"));
assert.ok(js.includes("g.f,g.top,g.shortFirst"));
assert.ok(js.includes("['len','wid','hei','thick','glue','slot','depth'"));
assert.ok(read('carton.html').includes('id="autoFlapDepth"'));
console.log('Automatic flap geometry: 15 cases, all four panels, open top, manual override and 5 brand masters passed.');
