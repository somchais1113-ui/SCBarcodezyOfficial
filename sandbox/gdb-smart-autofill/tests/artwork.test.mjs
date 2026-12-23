import test from 'node:test';
import assert from 'node:assert/strict';
import {createMockAdapter,checkDigit} from '../core.mjs';
import {createBatchSession} from '../batch-core.mjs';
import {MOCK_RECORDS} from '../mock-data.mjs';
import {prepareArtworkBatch,buildArtworkZip,createProofSVG,toArtworkData} from '../artwork-core.mjs';
async function batch(records=MOCK_RECORDS,input='800101 000205'){
  const s=createBatchSession(createMockAdapter(records));s.setInput(input);await s.lookup();return s;
}
test('proof: two SKU and two levels create 3 files, exclusion contains exact blocked LV3',async()=>{
  const s=await batch();assert.throws(()=>prepareArtworkBatch(s.state),/partial/);
  const p=prepareArtworkBatch(s.state,{allowPartial:true});
  assert.equal(p.jobs.length,3);assert.equal(p.manifest.productionReady,false);assert.equal(p.manifest.generated,3);
  assert.deepEqual(p.manifest.excluded.map(j=>[j.item,j.level]),[['000205',3]]);
  assert.deepEqual(p.jobs.map(j=>[j.item,j.level,j.data.qty,j.data.location]),[['800101',3,'120','CHN'],['800101',4,'1,200','CHN'],['000205',4,'144','THA']]);
  for(const j of p.jobs){assert.match(j.svg,new RegExp(j.data.manualItf14));assert.match(j.svg,/NOT FOR PRODUCTION/);assert.match(j.svg,new RegExp('width="'+j.size.w+'mm" height="'+j.size.h+'mm"'));}
  const z=await buildArtworkZip(s.state,{allowPartial:true}).arrayBuffer();
  const bytes=Buffer.from(z);assert.equal(bytes.readUInt32LE(0),0x04034b50);assert.ok(bytes.includes(Buffer.from('GDB_PROOF_MANIFEST.json')));assert.equal(bytes.readUInt16LE(bytes.length-12),4);
});
test('proof respects authoritative source GTIN even if not derivable from EAN or selected level',async()=>{
  const product=structuredClone(MOCK_RECORDS[0]),body='7200000000000';product.packaging[3].gtin14=body+checkDigit(body);
  const s=await batch([product],'800101');const jobs=prepareArtworkBatch(s.state).jobs;
  assert.equal(jobs[0].data.manualItf14,product.packaging[3].gtin14);
  assert.match(jobs[0].svg,new RegExp(product.packaging[3].gtin14));
});
test('round trip ITF encoded bars to source GTIN, not the item number',async()=>{
  const s=await batch();const job=prepareArtworkBatch(s.state,{allowPartial:true}).jobs[0];
  const bars=[...job.svg.matchAll(/<rect class="black" x="([\d.]+)" y="48.21" width="([\d.]+)" height="16.53"\/>/g)].map(m=>[Number(m[1]),Number(m[2])]);
  assert.equal(bars.length,39);
  const narrow=Math.min(...bars.map(b=>b[1])),width=(v)=>v/narrow>1.7?'w':'n';
  const runs=[];
  for(let i=0;i<bars.length;i++){runs.push(width(bars[i][1]));if(i<bars.length-1)runs.push(width(bars[i+1][0]-bars[i][0]-bars[i][1]));}
  assert.equal(runs.slice(0,4).join(''),'nnnn');assert.equal(runs.slice(-3).join(''),'wnn');
  const patterns={'nnwwn':'0','wnnnw':'1','nwnnw':'2','wwnnn':'3','nnwnw':'4','wnwnn':'5','nwwnn':'6','nnnww':'7','wnnwn':'8','nwnwn':'9'};
  let digits='';for(let i=4;i<74;i+=10){const pair=runs.slice(i,i+10);digits+=patterns[pair.filter((_,j)=>!(j%2)).join('')]+patterns[pair.filter((_,j)=>j%2).join('')];}
  assert.equal(digits,job.gtin14);
});
test('duplicate GTIN across SKUs blocks collision; missing GTIN cannot render',async()=>{
  const products=structuredClone(MOCK_RECORDS);products[1].packaging[4].gtin14=products[0].packaging[4].gtin14;
  const s=await batch(products);assert.equal(s.state.stats.ready,1);
  assert.equal(s.state.rows[0].outputs[1].issues.at(-1).code,'gtin-collision');
  assert.equal(s.state.rows[1].outputs[1].issues.at(-1).code,'gtin-collision');
  assert.throws(()=>createProofSVG({...s.state.rows[0].outputs[0].fields,gtin14:''}),/validation/);
});
test('XML special chars escaped, exact template fields mapped; unapproved blocked',async()=>{
  const s=await batch();const f=s.state.rows[0].outputs[0].fields;
  const svg=createProofSVG({...f,title:'A & B <tag>',thaiName:'ไทย & อังกฤษ'});
  assert.match(svg,/A &amp; B &lt;tag&gt;/);assert.doesNotMatch(svg,/<tag>/);
  assert.throws(()=>toArtworkData({...f,status:'Pending'}));
});
test('verified UI snapshot proof retains distinct provenance in manifest and SVG',async()=>{
  const adapter=createMockAdapter(MOCK_RECORDS);adapter.kind='gdb-ui-snapshot';
  const s=createBatchSession(adapter);s.setInput(MOCK_RECORDS[0].ean13);await s.lookup();
  const p=prepareArtworkBatch(s.state);
  assert.equal(p.manifest.source,'gdb-ui-snapshot');
  assert.ok(p.jobs.every(job=>job.svg.includes('GDB UI SNAPSHOT - NOT FOR PRODUCTION')));
});
