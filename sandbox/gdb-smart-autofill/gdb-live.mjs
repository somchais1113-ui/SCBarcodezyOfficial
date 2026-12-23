// Local server only. Vtiger Open Source REST contract:
// https://community.vtiger.com/help/vtigercrm/developers/third-party-app-integration.html
import {createHash} from 'node:crypto';
import {normalizeCode,validLookupCode,lookupCodeType} from './core.mjs';
import {BATCH_LIMIT} from './batch-core.mjs';
const SAFE_FIELD=/^[A-Za-z][A-Za-z0-9_]{0,79}$/;
const BASE=['itemNumber','recordId','shortName','nameTH','nameEN','ean13','originCode','status','active','modifiedAt'];
const PACK=['enabled','gtin14','conversionToSKU','grossWeightKg'];
export const requiredFields=()=>[...BASE.map(k=>[k]),...[3,4].flatMap(l=>PACK.map(k=>['packaging',String(l),k]))];
export const valueAt=(obj,path)=>path.reduce((o,k)=>o?.[k],obj);
const err=code=>Object.assign(new Error(code),{code});
export function validateEndpoint(url){
  let endpoint;try{endpoint=new URL(url);}catch{throw err('INVALID_ENDPOINT');}
  if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.search||endpoint.hash||!endpoint.pathname.endsWith('/webservice.php'))throw err('HTTPS_WEBSERVICE_REQUIRED');
  return endpoint;
}
export function inspectFieldMap(map,described){
  const fields=new Set(described?.fields?.map(f=>f.name)||[]);
  const invalid=[],used=new Set();
  for(const path of requiredFields()){
    const key=valueAt(map,path);
    // Gross weights are optional; missing source metadata never invents a value.
    if(path.at(-1)==='grossWeightKg'&&!key)continue;
    if(typeof key!=='string'||!SAFE_FIELD.test(key)||!fields.has(key)||used.has(key)){invalid.push(path.join('.'));continue;}
    used.add(key);
  }
  return {valid:invalid.length===0,invalid,fields:[...used]};
}
function validateCodes(codes){
  if(!Array.isArray(codes)||!codes.length||codes.length>BATCH_LIMIT||codes.some(v=>typeof v!=='string'||!validLookupCode(v)||v!==normalizeCode(v))||new Set(codes).size!==codes.length)throw err('INVALID_ITEM_CODES');
}
export function createQuery(codes,map,described){
  const checked=inspectFieldMap(map,described);
  if(!checked.valid)throw err('FIELD_MAPPING_REQUIRED');
  validateCodes(codes);
  const type=lookupCodeType(codes[0]);
  if(codes.some(code=>lookupCodeType(code)!==type))throw err('MIXED_QUERY_TYPES');
  return `select ${checked.fields.join(',')} from Products where ${map[type]} in (${codes.map(v=>"'"+v+"'").join(',')}) limit 100;`;
}
const str=v=>typeof v==='string'?v.trim():'';
const flag=v=>v===true||v===1||['yes','true','1'].includes(str(v).toLowerCase());
const origin=v=>{const m=str(v).match(/^([A-Z]{3})(?:\s*:\s*[^\r\n]+)?$/i);return m?m[1].toUpperCase():'';};
export function normalizeRecord(raw,map){
  const get=k=>raw?.[map[k]];
  const source={itemNumber:str(get('itemNumber')),recordId:str(get('recordId')),shortName:str(get('shortName')),nameTH:str(get('nameTH')),nameEN:str(get('nameEN')),ean13:str(get('ean13')),originCode:origin(get('originCode')),status:str(get('status')),active:flag(get('active')),modifiedAt:str(get('modifiedAt')),packaging:{}};
  for(const l of [2,3,4]){
    const p=map.packaging?.[l]||{},v=k=>p[k]?raw?.[p[k]]:null;
    source.packaging[l]={enabled:flag(v('enabled')),gtin14:str(v('gtin14')),conversionToSKU:v('conversionToSKU'),grossWeightKg:v('grossWeightKg')};
  }
  return source;
}
export function correlateRecords(codes,records,map){
  if(!Array.isArray(records)||records.length>=100)throw err('QUERY_LIMIT_OR_INVALID_RESPONSE');
  const wanted=new Set(codes),hits=new Map(),type=lookupCodeType(codes[0]);
  if(!type||codes.some(code=>lookupCodeType(code)!==type))throw err('MIXED_QUERY_TYPES');
  for(const raw of records){
    const record=normalizeRecord(raw,map),code=type==='ean13'?record.ean13:normalizeCode(record.itemNumber);
    // Never silently associate unrelated or non-string item codes.
    if(!wanted.has(code))throw err('UNEXPECTED_ITEM_IN_RESPONSE');
    if(!hits.has(code))hits.set(code,[]);
    hits.get(code).push(record);
  }
  return codes.map(code=>{
    const list=hits.get(code)||[];
    return list.length===1?{code,status:'found',record:list[0]}:{code,status:list.length?'duplicate':'not-found'};
  });
}
export function createGdbClient({url,username,accessKey,fieldMap,fetchImpl=fetch,now=()=>Date.now(),timeoutMs=12000}){
  const endpoint=validateEndpoint(url);
  if(typeof username!=='string'||!username.trim()||typeof accessKey!=='string'||!accessKey.trim())throw err('CREDENTIALS_REQUIRED');
  let session=null,described=null,created=0,pending=null;
  let stats={requests:0,authRequests:0,describeRequests:0,queryRequests:0,lastQueryMs:null};
  const statsCopy=()=>({...stats});
  async function call(operation,params={},method='GET'){
    if(!['getchallenge','login','describe','query'].includes(operation))throw err('OPERATION_NOT_ALLOWED');
    const body=new URLSearchParams({operation,...params}),target=new URL(endpoint);
    if(method==='GET')target.search=body;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
    stats.requests++;if(operation==='query')stats.queryRequests++;else if(operation==='describe')stats.describeRequests++;else stats.authRequests++;
    const start=now();
    try{
      const response=await fetchImpl(target,{method,redirect:'error',signal:controller.signal,headers:{Accept:'application/json',...(method==='POST'?{'Content-Type':'application/x-www-form-urlencoded'}:{})},...(method==='POST'?{body}: {})});
      if(!response.ok)throw err('UPSTREAM_HTTP_ERROR');
      const text=await response.text();
      if(text.length>2_000_000)throw err('UPSTREAM_RESPONSE_TOO_LARGE');
      let data;try{data=JSON.parse(text);}catch{throw err('UPSTREAM_NOT_JSON');}
      if(data?.success!==true){session=null;described=null;throw err('UPSTREAM_API_ERROR');}
      return data.result;
    }catch(e){
      // Never expose original URL with sessionName, payload, token or remote message.
      throw err(['UPSTREAM_HTTP_ERROR','UPSTREAM_API_ERROR','UPSTREAM_NOT_JSON','UPSTREAM_RESPONSE_TOO_LARGE'].includes(e?.code)?e.code:e?.name==='AbortError'?'UPSTREAM_TIMEOUT':'UPSTREAM_CONNECTION_FAILED');
    }finally{clearTimeout(timer);if(operation==='query')stats.lastQueryMs=Math.max(0,now()-start);}
  }
  async function auth(){
    if(session&&now()-created<8*60_000)return session;
    if(pending)return pending;
    pending=(async()=>{
      const ch=await call('getchallenge',{username});
      if(typeof ch?.token!=='string'||!ch.token)throw err('INVALID_CHALLENGE');
      // MD5 is only the legacy Vtiger challenge protocol; TLS is mandatory.
      const digest=createHash('md5').update(ch.token+accessKey).digest('hex');
      const res=await call('login',{username,accessKey:digest},'POST');
      if(typeof res?.sessionName!=='string'||!res.sessionName)throw err('INVALID_SESSION');
      session=res.sessionName;created=now();described=null;return session;
    })();
    try{return await pending;}finally{pending=null;}
  }
  async function describe(){
    const name=await auth();
    if(!described){const data=await call('describe',{sessionName:name,elementType:'Products'});if(!Array.isArray(data?.fields))throw err('INVALID_METADATA');described=data;}
    return described;
  }
  return {
    kind:'gdb-read-only',get metrics(){return statsCopy();},
    async describe(){const data=await describe();return {fields:data.fields.map(f=>({name:f.name,label:f.label,type:f.type?.name||''}))};},
    async check(){const d=await describe();const map=inspectFieldMap(fieldMap,d);return {connected:true,fieldCount:d.fields.length,mappingValid:map.valid,missingMappings:map.invalid,metrics:statsCopy()};},
    async lookupMany(codes){
      validateCodes(codes);const started=now(),before=stats.queryRequests;
      const d=await describe(),name=await auth();
      // Separate identifier fields, fixed bounded chunks, preserve original request order.
      const found=new Map();
      for(const type of ['itemNumber','ean13']){
        const group=codes.filter(code=>lookupCodeType(code)===type);
        for(let i=0;i<group.length;i+=20){
          const part=group.slice(i,i+20);
          const records=await call('query',{sessionName:name,query:createQuery(part,fieldMap,d)});
          for(const result of correlateRecords(part,records,fieldMap))found.set(result.code,result);
        }
      }
      return {results:codes.map(code=>found.get(code)),metrics:{elapsedMs:Math.max(0,now()-started),queryRequests:stats.queryRequests-before,totals:statsCopy()}};
    }
  };
}
