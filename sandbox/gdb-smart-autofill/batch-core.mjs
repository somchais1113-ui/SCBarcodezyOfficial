// Phase 02A: deterministic, mock-only batch lookup. No network calls.
import {normalizeCode,validLookupCode,recordMatchesLookup,mapProduct} from './core.mjs';
export const BATCH_LIMIT = 50;
export const BATCH_LEVELS = [3,4];

export function parseBatchInput(input) {
  const tokens = String(input ?? '').split(/[\s,;]+/).map(normalizeCode).filter(Boolean);
  const codes = [...new Set(tokens)];
  return {codes, duplicateCount: tokens.length-codes.length, overLimit:codes.length>BATCH_LIMIT};
}
const rowLabels = {
  invalid:'Item Number หรือ EAN-13 ไม่ถูกต้อง', 'not-found':'ไม่พบสินค้า', duplicate:'พบรหัสซ้ำในต้นทาง',
  mismatch:'รหัสข้อมูลไม่ตรงกับคำขอ', missing:'ต้นทางไม่ส่งผลลัพธ์', error:'ค้นหาไม่สำเร็จ'
};

export function mapBatchRows(rows, levels) {
  const mapped = rows.map(row=>{
    const outputs = levels.map(level => {
      if(row.status==='found') {
        try {
          return {level,...mapProduct(row.record,level)};
        } catch {
          return {level,ready:false,fields:null,issues:[{code:'mapping',label:'ข้อมูลต้นทางไม่สามารถแปลงได้',severity:'error'}]};
        }
      }
      return {level,ready:false,fields:null,issues:[{code:row.status,label:rowLabels[row.status]||rowLabels.error,severity:'error'}]};
    });
    return {...row,outputs};
  });
  const outputs=mapped.flatMap(row=>row.outputs);
  const seen=new Map();
  for(const output of outputs)if(output.ready){
    const code=output.fields.gtin14;if(!seen.has(code))seen.set(code,[]);seen.get(code).push(output);
  }
  for(const list of seen.values())if(list.length>1)for(const output of list){
    output.ready=false;output.issues=[...output.issues,{code:'gtin-collision',label:'GTIN ซ้ำในชุดงาน — ตรวจสอบ Master Data',severity:'error'}];
  }
  return {rows:mapped,stats:{items:mapped.length,found:mapped.filter(r=>r.status==='found').length,planned:outputs.length,ready:outputs.filter(o=>o.ready).length,blocked:outputs.filter(o=>!o.ready).length}};
}
export function createBatchSession(adapter,onChange=()=>{},now=()=>performance.now()) {
  let serial=0, sourceRows=[];
  let state={source:['gdb-read-only','gdb-ui-snapshot'].includes(adapter.kind)?adapter.kind:'synthetic-mock-only',input:'',levels:[3,4],parsed:parseBatchInput(''),status:'idle',requests:0,elapsedMs:null,error:null,metrics:null,...mapBatchRows([],[])};
  const publish=patch=>{state={...state,...patch};onChange(state);return state;};
  const reset=()=>{sourceRows=[];return mapBatchRows([],state.levels);};
  return {
    get state(){return state;},
    setInput(input){
      input=String(input??''); if(input===state.input)return state;
      serial++;
      return publish({input,parsed:parseBatchInput(input),status:'idle',elapsedMs:null,error:null,metrics:null,...reset()});
    },
    setLevels(levels){
      const unique=[...new Set(levels.map(Number))];
      if(unique.some(level=>!BATCH_LEVELS.includes(level)))throw new RangeError('Unsupported batch level');
      unique.sort((a,b)=>a-b);
      return publish({levels:unique,...mapBatchRows(sourceRows,unique)});
    },
    async lookup(){
      const current=++serial,parsed=parseBatchInput(state.input);
      const {codes,overLimit}=parsed;
      if(!codes.length||overLimit||!state.levels.length){
        return publish({parsed,status:overLimit?'limit':'invalid',elapsedMs:null,error:null,metrics:null,...reset()});
      }
      const valid=codes.filter(validLookupCode),start=now();
      publish({parsed,status:'loading',elapsedMs:null,error:null,metrics:null,requests:state.requests+(valid.length?1:0),...reset()});
      let responses=[],failed=false,error=null;
      try{if(valid.length){responses=await adapter.lookupMany(valid);if(!Array.isArray(responses))throw new Error('Invalid response');}}
      catch(e){failed=true;error=adapter.kind==='gdb-read-only'&&/^[A-Z_]{1,50}$/.test(e?.message||'')?e.message:'LOOKUP_FAILED';}
      if(current!==serial)return state;
      // Associate by exact requested identifier, never by response order.
      const buckets=new Map();
      for(const result of responses){
        if(!result||typeof result.code!=='string')continue;
        const key=normalizeCode(result.code);
        if(!valid.includes(key))continue;
        if(!buckets.has(key))buckets.set(key,[]);
        buckets.get(key).push(result);
      }
      sourceRows=codes.map(code=>{
        if(!validLookupCode(code))return {code,status:'invalid'};
        if(failed)return {code,status:'error'};
        const hits=buckets.get(code)||[];
        if(!hits.length)return {code,status:'missing'};
        if(hits.length!==1)return {code,status:'duplicate'};
        const result=hits[0];
        if(result.status==='found'){
          if(!result.record||!recordMatchesLookup(result.record,code))return {code,status:'mismatch'};
          return {code,status:'found',record:result.record};
        }
        return {code,status:Object.hasOwn(rowLabels,result.status)?result.status:'error'};
      });
      return publish({status:'complete',elapsedMs:Math.max(0,now()-start),error,metrics:adapter.metrics||null,...mapBatchRows(sourceRows,state.levels)});
    }
  };
}
export function createBatchPayload(state,{allowPartial=false}={}) {
  if(state.status!=='complete'||!state.stats.ready)throw new Error('No ready proof outputs');
  if(state.stats.blocked&&!allowPartial)throw new Error('Explicit partial selection required');
  const items=[],excluded=[];
  for(const row of state.rows)for(const output of row.outputs){
    if(output.ready)items.push({...output.fields});
    else excluded.push({item:row.code,level:output.level,issues:output.issues.filter(i=>i.severity==='error').map(i=>i.label)});
  }
  return {source:['gdb-read-only','gdb-ui-snapshot'].includes(state.source)?state.source:'synthetic-mock-only',productionReady:false,items,excluded};
}
