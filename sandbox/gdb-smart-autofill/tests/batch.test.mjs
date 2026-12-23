import test from 'node:test';
import assert from 'node:assert/strict';
import {createMockAdapter} from '../core.mjs';
import {MOCK_RECORDS} from '../mock-data.mjs';
import {parseBatchInput,createBatchSession,createBatchPayload} from '../batch-core.mjs';

const setup=(input='800101\n000205',adapter=createMockAdapter(MOCK_RECORDS))=>{
  const session=createBatchSession(adapter);session.setInput(input);return {session,adapter};
};
test('paste supports normal separators, alphanumerics and leading zeros, removes only exact duplicate tokens',()=>{
  const p=parseBatchInput(' 800101\n000205\tfi800003,800101;000205 BAD! ');
  assert.deepEqual(p.codes,['800101','000205','FI800003','BAD!']);
  assert.equal(p.duplicateCount,2);assert.equal(p.overLimit,false);
});
test('single batch request; one source record per code maps LV3 and LV4 independently',async()=>{
  const {session,adapter}=setup();await session.lookup();
  assert.equal(adapter.calls,1);assert.equal(session.state.requests,1);
  assert.deepEqual(session.state.stats,{items:2,found:2,planned:4,ready:3,blocked:1});
  const [a,b]=session.state.rows;
  assert.equal(a.outputs[0].fields.qty,120);assert.equal(a.outputs[1].fields.qty,1200);
  assert.equal(a.outputs[0].fields.title,'DEMO GEL 0.5 BLUE');assert.equal(a.outputs[1].fields.location,'CHN');
  assert.equal(b.outputs[0].ready,false);assert.equal(b.outputs[0].fields.gtin14,'');assert.equal(b.outputs[0].fields.qty,null);
  assert.equal(b.outputs[1].fields.item,'000205');assert.equal(b.outputs[1].fields.qty,144);assert.equal(b.outputs[1].fields.location,'THA');
  assert.equal(b.outputs[1].fields.grossWeightKg,4.2);
});
test('duplicate pasted inputs do not cause extra source requests or outputs',async()=>{
  const {session,adapter}=setup('800101\n800101\n000205');await session.lookup();
  assert.equal(adapter.calls,1);assert.equal(session.state.stats.items,2);assert.equal(session.state.parsed.duplicateCount,1);
});
test('choosing levels remaps retained data without a new request',async()=>{
  const {session,adapter}=setup();await session.lookup();session.setLevels([4]);
  assert.deepEqual(session.state.stats,{items:2,found:2,planned:2,ready:2,blocked:0});assert.equal(adapter.calls,1);
  session.setLevels([3,4]);assert.equal(session.state.stats.ready,3);assert.equal(adapter.calls,1);
  session.setLevels([]);assert.equal(session.state.stats.planned,0);assert.throws(()=>createBatchPayload(session.state));
});
test('over-limit request rejected, not silently truncated',async()=>{
  const {session,adapter}=setup(Array.from({length:51},(_,i)=>String(700000+i)).join('\n'));
  await session.lookup();assert.equal(session.state.status,'limit');assert.equal(adapter.calls,0);assert.equal(session.state.rows.length,0);
});
test('invalid, not-found, inactive and incomplete items block independently',async()=>{
  const {session,adapter}=setup('800101\n000205\nFI800003\n800404\n999999\nBAD!');
  await session.lookup();assert.equal(adapter.calls,1);assert.equal(session.state.stats.ready,3);assert.equal(session.state.stats.blocked,9);
  assert.deepEqual(session.state.rows.map(r=>r.status),['found','found','found','found','not-found','invalid']);
  assert.equal(session.state.rows[2].outputs[0].ready,false);
  assert.equal(session.state.rows[3].outputs[1].ready,false);
});
test('all invalid codes do not make a lookup; each remains visible and blocked',async()=>{
  const {session,adapter}=setup('bad! xx');await session.lookup();
  assert.equal(adapter.calls,0);assert.equal(session.state.stats.blocked,4);
});
test('reordered and extra results cannot mix SKU mappings',async()=>{
  const real=createMockAdapter(MOCK_RECORDS);
  const {session}=setup(undefined,{lookupMany:async codes=>[...(await real.lookupMany(codes)).reverse(),{code:'999999',status:'found',record:MOCK_RECORDS[0]}]});
  await session.lookup();
  assert.deepEqual(session.state.rows.map(r=>r.outputs[1].fields.item),['800101','000205']);
  assert.deepEqual(session.state.rows.map(r=>r.outputs[1].fields.qty),[1200,144]);
});
test('missing response, duplicate response, and mismatched record are blocked',async()=>{
  const {session}=setup('800101 000205 800404',{lookupMany:async()=>[
    {code:'800101',status:'found',record:MOCK_RECORDS[1]},
    {code:'000205',status:'found',record:MOCK_RECORDS[1]},
    {code:'000205',status:'found',record:MOCK_RECORDS[1]}
  ]});
  await session.lookup();
  assert.deepEqual(session.state.rows.map(r=>r.status),['mismatch','duplicate','missing']);assert.equal(session.state.stats.ready,0);
});
test('duplicate source rows rejected independently',async()=>{
  const {session}=setup(undefined,createMockAdapter([...MOCK_RECORDS,MOCK_RECORDS[0]]));await session.lookup();
  assert.equal(session.state.rows[0].status,'duplicate');assert.equal(session.state.stats.ready,1);
});
test('lookup errors never reuse earlier data',async()=>{
  let fail=false;const source=createMockAdapter(MOCK_RECORDS);
  const {session}=setup(undefined,{lookupMany:codes=>{if(fail)throw Error('internal');return source.lookupMany(codes);}});
  await session.lookup();fail=true;await session.lookup();
  assert.equal(session.state.stats.ready,0);assert.equal(session.state.rows[0].status,'error');
});
test('changing input immediately invalidates results and prevents stale response overwrite',async()=>{
  let resolve;const {session}=setup('800101',{lookupMany:()=>new Promise(r=>resolve=r)});
  const pending=session.lookup();session.setInput('000205');
  resolve([{code:'800101',status:'found',record:MOCK_RECORDS[0]}]);await pending;
  assert.equal(session.state.status,'idle');assert.equal(session.state.rows.length,0);assert.equal(session.state.input,'000205');
});
test('overlapping requests use only the latest result',async()=>{
  const requests=[];const {session}=setup('800101',{lookupMany:()=>new Promise(r=>requests.push(r))});
  const first=session.lookup();session.setInput('000205');const second=session.lookup();
  requests[1]([{code:'000205',status:'found',record:MOCK_RECORDS[1]}]);await second;
  requests[0]([{code:'800101',status:'found',record:MOCK_RECORDS[0]}]);await first;
  assert.equal(session.state.rows[0].code,'000205');
});
test('level selection during pending lookup applied to latest results',async()=>{
  let resolve;const {session}=setup('800101',{lookupMany:()=>new Promise(r=>resolve=r)});
  const pending=session.lookup();session.setLevels([4]);resolve([{code:'800101',status:'found',record:MOCK_RECORDS[0]}]);await pending;
  assert.equal(session.state.rows[0].outputs.length,1);assert.equal(session.state.rows[0].outputs[0].fields.qty,1200);
});
test('explicit partial payload exports only ready demo fields plus excluded items and reasons',async()=>{
  const {session}=setup();await session.lookup();
  assert.throws(()=>createBatchPayload(session.state),/partial/);
  const p=createBatchPayload(session.state,{allowPartial:true});
  assert.equal(p.productionReady,false);assert.equal(p.source,'synthetic-mock-only');
  assert.deepEqual(p.items.map(i=>[i.item,i.level,i.qty]),[['800101',3,120],['800101',4,1200],['000205',4,144]]);
  assert.deepEqual(p.excluded.map(i=>[i.item,i.level]),[['000205',3]]);
  assert.equal(p.excluded[0].issues.length,1);
  session.setInput('999999');assert.throws(()=>createBatchPayload(session.state));
});
test('all-ready payload needs no partial acknowledgement; empty batch cannot export',async()=>{
  const {session}=setup('800101');await session.lookup();
  assert.equal(createBatchPayload(session.state).items.length,2);
  session.setInput(' ');await session.lookup();assert.equal(session.state.status,'invalid');assert.throws(()=>createBatchPayload(session.state));
});

test('exact EAN-13 lookup maps actual item identity, never suffixes; invalid check digit blocked',async()=>{
  const adapter=createMockAdapter(MOCK_RECORDS),s=createBatchSession(adapter),a=MOCK_RECORDS[0],b=MOCK_RECORDS[1];
  const bad=a.ean13.slice(0,-1)+((Number(a.ean13.at(-1))+1)%10);
  s.setInput([a.ean13,b.ean13,bad].join('\n'));await s.lookup();
  assert.equal(adapter.calls,1);
  assert.deepEqual(s.state.rows.map(r=>r.status),['found','found','invalid']);
  assert.equal(s.state.rows[0].outputs[0].fields.item,a.itemNumber);
  assert.equal(s.state.stats.ready,3);
});
test('same product requested as item and EAN cannot create duplicate artwork',async()=>{
  const a=MOCK_RECORDS[0],s=createBatchSession(createMockAdapter(MOCK_RECORDS));
  s.setInput([a.itemNumber,a.ean13].join(' '));await s.lookup();
  assert.equal(s.state.stats.ready,0);assert.equal(s.state.stats.blocked,4);
  assert.ok(s.state.rows.every(r=>r.outputs.every(o=>o.issues.some(i=>i.code==='gtin-collision'))));
});
test('wrong EAN result cannot populate unrelated product',async()=>{
  const a=MOCK_RECORDS[0],b=MOCK_RECORDS[1];
  const s=createBatchSession({lookupMany:async()=>[{code:a.ean13,status:'found',record:b}]});
  s.setInput(a.ean13);await s.lookup();
  assert.equal(s.state.rows[0].status,'mismatch');assert.equal(s.state.stats.ready,0);
});
