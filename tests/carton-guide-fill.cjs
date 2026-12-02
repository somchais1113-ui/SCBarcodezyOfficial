'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const js=read('assets/carton.js'),m=read('assets/carton-gtin.js'),h=read('carton.html'),p=read('assets/carton-production.js');
const api=new Function(read('assets/studio/barcode.js')+'\n'+m+'\nreturn CartonGTIN;')();
for(const id of ['elephant','quantum','kioku','elfen-glow','elfen-luna']){
 const master=JSON.parse(read('assets/carton-brands/'+id+'.json')),short=master.panelOrder!=='long-first';
 for(const level of ['3','4'])for(const scale of [.5,1,1.4]){
  const [l,w,H]=[Math.max(...master.dimensionsMM.slice(0,2)),Math.min(...master.dimensionsMM.slice(0,2)),master.dimensionsMM[2]].map(v=>v*scale);
  const partBox=i=>({w:(i%2===0)!==short?l:w,h:H}),s=api.sizes[level],ps=api.placements(master.nonprintGuides,partBox,s.w,s.h);
  assert.equal(ps.length,2);
  for(const q of ps){const guide=master.nonprintGuides[q.index],b=partBox(q.i);assert.ok(q.valid);assert.equal(q.x,guide.x*b.w);assert.equal(q.y,guide.y*b.h);assert.equal(q.w,guide.w*b.w);assert.equal(q.h,guide.h*b.h);assert.equal(q.belowNominal,q.w+.001<s.w||q.h+.001<s.h);}
 }
}
assert.equal(api.placements([{panel:0,part:'wall',x:.9,y:0,w:.2,h:1}],()=>({w:100,h:100}),60,35)[0].valid,false);
assert.ok(m.includes('viewBox="0 .95 172.54 99.22"'));assert.ok(js.includes("a.autoFill?{preserveAspectRatio:'none'}"));assert.ok(p.includes('if(asset.autoFill)'));
assert.ok(js.includes("assets[o.asset]={...a,ratio,mmWidth:p.w}"));assert.ok(js.includes("CartonGTIN.build(d,auto)"));
assert.ok(js.includes("$('exportInkHost').append(compact)"));assert.ok(!js.includes("$('openExport').before(compact)"));
assert.ok(h.includes('id="mockup"'));assert.ok(js.includes("render3(c,{background:null,zoom:1})"));assert.ok(js.includes("name+'_Mockup.png'"));
assert.ok(js.includes("autoBarcodeWarnings()"));new Function(js);new Function(m);new Function(p);
console.log('Full guide fit across 5 brands, 2 levels, 3 scales; export ink and mockup wiring passed');
