'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const api=new Function(read('assets/studio/barcode.js')+'\n'+read('assets/carton-gtin.js')+'\nreturn CartonGTIN;')();
const data={gtin13:'8851907346492',gtinLevel:'3',qty:'20',grossWeight:'',manualItf14:''};
assert.equal(api.getITF14(api.assertValid(data)).value[0],'3');
assert.equal(api.getITF14(api.assertValid({...data,gtinLevel:'4'})).value[0],'4');
assert.throws(()=>api.assertValid({...data,gtin13:'8851907346499'}));
assert.throws(()=>api.assertValid({...data,qty:'0'}));
for(const id of ['elephant','quantum','kioku','elfen-glow','elfen-luna']){const p=JSON.parse(read('assets/carton-brands/'+id+'.json')),l=Math.max(...p.dimensionsMM.slice(0,2)),w=Math.min(...p.dimensionsMM.slice(0,2)),H=p.dimensionsMM[2],short=p.panelOrder!=='long-first';for(const level of ['3','4']){const s=api.sizes[level],ps=api.placements(p.nonprintGuides,i=>({w:(i%2===0)!==short?l:w,h:H}),s.w,s.h);assert.equal(ps.length,2);assert.ok(ps.every((z,i)=>z.valid&&Math.abs(z.w-p.nonprintGuides[i].w*((z.i%2===0)!==short?l:w))<1e-8&&Math.abs(z.h-p.nonprintGuides[i].h*H)<1e-8));}}
const h=read('carton.html'),j=read('assets/carton.js');assert.equal((h.match(/id="openTrace"/g)||[]).length,1);assert.ok(h.indexOf('id="openTrace"')<h.indexOf('<div class="layout">'));assert.ok(j.includes('autoBarcodeProblems()'));assert.ok(j.includes('syncAutoBarcode()'));new Function(j);
console.log('GTIN level and full-area two-guide placement checks passed');
