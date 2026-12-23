import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCode,validItemCode,checkDigit,validGTIN,mapProduct,createMockAdapter,createLookupSession} from '../core.mjs';
import {MOCK_RECORDS} from '../mock-data.mjs';
const clone = record => structuredClone(record);
const first = MOCK_RECORDS[0];
test('all synthetic present codes pass check digit validation',()=>{
  assert.equal(checkDigit('400638133393'),'1');
  for(const r of MOCK_RECORDS){
    assert.equal(validGTIN(r.ean13,13),true);
    for(const level of Object.values(r.packaging)) if(level.enabled) assert.equal(validGTIN(level.gtin14,14),true);
  }
});
test('exact string normalization preserves leading zeros and alphanumeric IDs',async()=>{
  const adapter=createMockAdapter(MOCK_RECORDS);
  assert.equal(normalizeCode('  000205  '),'000205');
  assert.equal(normalizeCode('fi800003'),'FI800003');
  assert.equal(validItemCode('000205'),true);assert.equal(validItemCode('205'),false);
  assert.equal(validItemCode('80%101'),false);
  assert.equal((await adapter.lookup('000205')).record.itemNumber,'000205');
  assert.equal((await adapter.lookup('fi800003')).record.itemNumber,'FI800003');
  assert.equal((await adapter.lookup('999999')).status,'not-found');
});
test('GDB authoritative mappings: short name, country, per-level qty and GTIN',()=>{
  for(const [level,qty] of [[2,12],[3,120],[4,1200]]){
    const x=mapProduct(first,level);
    assert.equal(x.ready,true);assert.equal(x.fields.title,first.shortName);
    assert.equal(x.fields.thaiName,first.nameTH);assert.equal(x.fields.englishName,first.nameEN);
    assert.equal(x.fields.location,'CHN');assert.equal(x.fields.qty,qty);
    assert.equal(x.fields.gtin14,first.packaging[level].gtin14);
    assert.equal(x.fields.grossWeightKg,null);assert.equal(x.fields.lot,'');
    assert.equal(x.issues.some(v=>v.code==='weight'&&v.severity==='warning'),true);
  }
});
test('no substitute, generated GTIN or cross-level values on disabled level',()=>{
  const x=mapProduct(MOCK_RECORDS[1],3);assert.equal(x.ready,false);
  assert.equal(x.fields.gtin14,'');assert.equal(x.fields.qty,null);
  assert.equal(x.issues.some(v=>v.code==='level'),true);
  const active=mapProduct(MOCK_RECORDS[1],4);
  assert.equal(active.ready,true);assert.equal(active.fields.qty,144);assert.equal(active.fields.grossWeightKg,4.2);
});
test('inactive and not-approved records are blocked',()=>{
  const x=mapProduct(MOCK_RECORDS[2],3);
  assert.equal(x.ready,false);
  assert.ok(x.issues.some(i=>i.code==='approval'));
  assert.ok(x.issues.some(i=>i.code==='active'));
});
test('missing short name, origin and quantity do not fall back to another field',()=>{
  const x=mapProduct(MOCK_RECORDS[3],3);
  assert.equal(x.ready,false);assert.equal(x.fields.title,'');assert.equal(x.fields.location,'');assert.equal(x.fields.qty,null);
  for(const code of ['title','origin','qty'])assert.ok(x.issues.some(i=>i.code===code));
});
test('invalid GTIN or EAN blocks readiness; never auto-corrects',()=>{
  const r=clone(first);r.ean13='2000008001010';r.packaging[3].gtin14='00000000000001';
  const x=mapProduct(r,3);assert.equal(x.ready,false);
  assert.ok(x.issues.some(i=>i.code==='ean13'));assert.ok(x.issues.some(i=>i.code==='gtin14'));
  assert.equal(x.fields.gtin14,'00000000000001');
});
test('zero or missing GTIN never creates valid output',()=>{
  const r=clone(first);r.packaging[3].gtin14='0';r.packaging[3].conversionToSKU='0';
  const x=mapProduct(r,3);assert.equal(x.ready,false);assert.equal(x.fields.qty,null);
});
test('malformed/unsafe quantity stays invalid',()=>{
  for(const n of [-1,0,'NaN','1.5','9007199254740993','Infinity','1,2','12,34','1,,200']){
    const r=clone(first);r.packaging[3].conversionToSKU=n;assert.equal(mapProduct(r,3).fields.qty,null);
  }
  const r=clone(first);r.packaging[4].conversionToSKU='1,200';
  assert.equal(mapProduct(r,4).fields.qty,1200);
});
test('duplicate record is rejected; no first-match guessing',async()=>{
  const a=createMockAdapter([first,clone(first)]);
  assert.equal((await a.lookup(first.itemNumber)).status,'duplicate');
});
test('session switches selected level without sending another request',async()=>{
  const a=createMockAdapter(MOCK_RECORDS),s=createLookupSession(a);
  s.setCode('800101');await s.lookup();assert.equal(s.state.mapped.fields.qty,120);
  s.setLevel(4);assert.equal(s.state.mapped.fields.qty,1200);
  s.setLevel(2);assert.equal(s.state.mapped.fields.qty,12);
  assert.equal(s.state.requests,1);assert.equal(a.calls,1);
});
test('changing SKU clears previous mapped data immediately; not found cannot reuse',async()=>{
  const s=createLookupSession(createMockAdapter(MOCK_RECORDS));
  s.setCode('800101');await s.lookup();assert.equal(s.state.status,'found');
  s.setCode('888888');assert.equal(s.state.mapped,null);assert.equal(s.state.record,null);
  await s.lookup();assert.equal(s.state.status,'not-found');assert.equal(s.state.mapped,null);
});
test('late response from old request cannot overwrite newer SKU',async()=>{
  let finishFirst;
  const adapter={lookup:code=>code===first.itemNumber?new Promise(resolve=>{finishFirst=resolve;}):Promise.resolve({status:'found',record:clone(MOCK_RECORDS[1])})};
  const s=createLookupSession(adapter);
  s.setCode(first.itemNumber);const waiting=s.lookup();
  s.setCode('000205');const newer=s.lookup();await newer;
  finishFirst({status:'found',record:clone(first)});await waiting;
  assert.equal(s.state.record.itemNumber,'000205');assert.equal(s.state.mapped.fields.item,'000205');
});
test('wrong returned record is blocked',async()=>{
  const s=createLookupSession({lookup:async()=>({status:'found',record:first})});
  s.setCode('000205');await s.lookup();assert.equal(s.state.status,'mismatch');assert.equal(s.state.mapped,null);
});
test('adapter error clears result and does not leak error details',async()=>{
  const s=createLookupSession({lookup:async()=>{throw new Error('internal detail');}});
  s.setCode('800101');await s.lookup();assert.equal(s.state.status,'error');assert.equal(s.state.mapped,null);
  assert.equal(s.state.error,'Lookup failed');
});
test('new level selected while lookup pending controls mapping, not old level',async()=>{
  let finish;const s=createLookupSession({lookup:()=>new Promise(r=>{finish=r;})});
  s.setCode('800101');const waiting=s.lookup();s.setLevel(4);
  finish({status:'found',record:first});await waiting;
  assert.equal(s.state.mapped.fields.level,4);assert.equal(s.state.mapped.fields.qty,1200);
});

test('all-zero sentinel GTIN is not treated as assigned or usable',()=>{
  assert.equal(validGTIN('0000000000000',13),false);
  assert.equal(validGTIN('00000000000000',14),false);
});
