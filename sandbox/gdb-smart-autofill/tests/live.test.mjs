import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createGdbClient,createQuery,inspectFieldMap,requiredFields,normalizeRecord,correlateRecords,validateEndpoint} from '../gdb-live.mjs';
import {MOCK_RECORDS} from '../mock-data.mjs';
import {createBatchSession,createBatchPayload} from '../batch-core.mjs';
const map={packaging:{2:{},3:{},4:{}}};
for(const path of requiredFields()){
  const parent=path.slice(0,-1).reduce((o,k)=>o[k],map);
  parent[path.at(-1)]='f_'+path.join('_');
}
const schema={fields:requiredFields().map(path=>({name:path.reduce((o,k)=>o[k],map),label:path.join('.'),type:{name:'string'}}))};
const raw=record=>{
  const values={};
  for(const path of requiredFields()){
    const key=path.reduce((o,k)=>o[k],map);
    values[key]=path.reduce((o,k)=>o?.[k],record);
  }
  return values;
};
function setup(extra={}){
  const calls=[];
  const fetchImpl=async(url,init)=>{
    const p=init.method==='POST'?init.body:new URL(url).searchParams;
    calls.push({operation:p.get('operation'),p:new URLSearchParams(p),redirect:init.redirect});
    let result;
    switch(p.get('operation')){
      case 'getchallenge':result={token:'synthetic-challenge'};break;
      case 'login':result={sessionName:'session-synthetic'};break;
      case 'describe':result=schema;break;
      case 'query':{
        const codes=[...p.get('query').matchAll(/'([A-Z0-9]+)'/g)].map(m=>m[1]);
        result=MOCK_RECORDS.filter(x=>codes.includes(p.get('query').includes('where f_ean13 in')?x.ean13:x.itemNumber)).map(raw).reverse();break;
      }
      default:throw Error('unexpected operation');
    }
    return {ok:true,text:async()=>JSON.stringify({success:true,result})};
  };
  return {calls,client:createGdbClient({url:'https://example.invalid/webservice.php',username:'demo',accessKey:'synthetic-key',fieldMap:map,fetchImpl,...extra})};
}
test('HTTPS only, no userinfo, query string, redirect or alternate operation',()=>{
  for(const u of ['http://example.invalid/webservice.php','https://u:p@example.invalid/webservice.php','https://example.invalid/index.php','https://example.invalid/webservice.php?key=x'])assert.throws(()=>validateEndpoint(u));
  assert.equal(validateEndpoint('https://example.invalid/crm/webservice.php').protocol,'https:');
});
test('unknown or duplicated API fields fail closed',()=>{
  const bad=structuredClone(map);bad.nameTH='cf_unknown';bad.nameEN=bad.itemNumber;
  assert.deepEqual(inspectFieldMap(bad,schema).invalid,['nameTH','nameEN']);
  assert.throws(()=>createQuery(['800101'],bad,schema));
});
test('exact IN query preserves leading zero and rejects syntax characters and duplicates',()=>{
  const q=createQuery(['000205','FI800003'],map,schema);
  assert.match(q,/from Products where f_itemNumber in \('000205','FI800003'\) limit 100;/);
  assert.doesNotMatch(q,/select \*/i);
  for(const codes of [["000205' or 1=1"],['000205','000205'],[205],[]])assert.throws(()=>createQuery(codes,map,schema));
});
test('challenge + MD5 login + Products describe + precise query; session reused after first request',async()=>{
  const {client,calls}=setup();
  const info=await client.check();assert.equal(info.mappingValid,true);
  const data=await client.lookupMany(['800101','000205']);
  assert.deepEqual(data.results.map(r=>r.record.itemNumber),['800101','000205']);
  assert.deepEqual(calls.map(c=>c.operation),['getchallenge','login','describe','query']);
  assert.equal(calls[1].p.get('accessKey'),createHash('md5').update('synthetic-challengesynthetic-key').digest('hex'));
  assert.ok(calls.every(c=>c.redirect==='error'));
  assert.equal(data.metrics.queryRequests,1);
  await client.lookupMany(['000205']);assert.equal(calls.length,5);
  assert.equal(calls[4].operation,'query');
});
test('50 SKUs split into 20/20/10 bounded queries, not 50',async()=>{
  const {client,calls}=setup();
  const codes=Array.from({length:50},(_,i)=>String(700000+i));
  const r=await client.lookupMany(codes);assert.equal(r.metrics.queryRequests,3);assert.equal(r.results.length,50);
  assert.deepEqual(calls.filter(x=>x.operation==='query').map(c=>[...c.p.get('query').matchAll(/'([A-Z0-9]+)'/g)].length),[20,20,10]);
});
test('empty optional gross weight; false flags and invalid numeric barcode identifiers not invented',()=>{
  const r=raw(MOCK_RECORDS[1]);r[map.originCode]='THA : THAILAND';r[map.active]='No';r[map.ean13]=1234567890123;
  const record=normalizeRecord(r,map);assert.equal(record.originCode,'THA');assert.equal(record.active,false);assert.equal(record.ean13,'');
  assert.equal(record.itemNumber,'000205');assert.equal(record.packaging[4].conversionToSKU,144);
});
test('unexpected identity or capped results blocked; exact duplicate blocked',()=>{
  assert.throws(()=>correlateRecords(['800101'],[raw(MOCK_RECORDS[1])],map),/UNEXPECTED/);
  assert.throws(()=>correlateRecords(['800101'],Array(100).fill(raw(MOCK_RECORDS[0])),map),/QUERY_LIMIT/);
  assert.equal(correlateRecords(['800101'],[raw(MOCK_RECORDS[0]),raw(MOCK_RECORDS[0])],map)[0].status,'duplicate');
});
test('failed HTTPS transport never includes source URLs, credentials, or upstream error detail',async()=>{
  const {client}=setup({fetchImpl:async()=>{throw Error('sensitive synthetic text');}});
  await assert.rejects(client.check(),e=>e.code==='UPSTREAM_CONNECTION_FAILED'&&!e.message.includes('synthetic'));
});
test('invalid mapping makes no query; no credentials sent for invalid input',async()=>{
  const a=setup({fieldMap:{}});await assert.rejects(a.client.lookupMany(['800101']),/FIELD_MAPPING_REQUIRED/);assert.equal(a.calls.filter(x=>x.operation==='query').length,0);
  const b=setup();await assert.rejects(b.client.lookupMany(['bad!']),/INVALID_ITEM_CODES/);assert.equal(b.calls.length,0);
});
test('full fake Vtiger transport to batch core preserves live provenance, mapping and validation',async()=>{
  const {client}=setup();
  const adapter={kind:'gdb-read-only',async lookupMany(codes){return (await client.lookupMany(codes)).results;}};
  const s=createBatchSession(adapter);s.setInput('800101 000205');await s.lookup();
  // This only validates the transport contract; not an actual GDB connection.
  assert.equal(s.state.stats.ready,3);assert.equal(s.state.source,'gdb-read-only');
  assert.equal(createBatchPayload(s.state,{allowPartial:true}).source,'gdb-read-only');
});

test('four exact EAN-13 keys use a single query and preserve input order',async()=>{
  const {client,calls}=setup(),codes=MOCK_RECORDS.map(r=>r.ean13).reverse();
  const result=await client.lookupMany(codes);
  assert.equal(result.metrics.queryRequests,1);
  assert.deepEqual(result.results.map(r=>r.record.ean13),codes);
  assert.match(calls.at(-1).p.get('query'),/where f_ean13 in/);
});
test('mixed item and EAN identifiers use two precise field queries',async()=>{
  const {client,calls}=setup(),codes=[MOCK_RECORDS[0].ean13,'000205',MOCK_RECORDS[2].ean13];
  const result=await client.lookupMany(codes);
  assert.deepEqual(result.results.map(r=>r.code),codes);
  assert.deepEqual(result.results.map(r=>r.record.itemNumber),['800101','000205','FI800003']);
  assert.equal(calls.filter(c=>c.operation==='query').length,2);
  assert.throws(()=>createQuery(codes,map,schema),/MIXED_QUERY_TYPES/);
});
test('bad EAN check digit rejected before any transport and unexpected EAN blocked',async()=>{
  const {client,calls}=setup(),code=MOCK_RECORDS[0].ean13,bad=code.slice(0,-1)+((Number(code.at(-1))+1)%10);
  await assert.rejects(client.lookupMany([bad]),/INVALID_ITEM_CODES/);
  assert.equal(calls.length,0);
  assert.throws(()=>correlateRecords([code],[raw(MOCK_RECORDS[1])],map),/UNEXPECTED/);
});
