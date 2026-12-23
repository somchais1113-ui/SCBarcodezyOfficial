import {FIELDS,normalize,valid,quantity,inspectRows,sheetLink,headerKeys,changedRecords} from "./core.js";
const ORIGIN="https://barcodezyofficial.vercel.app";
const CORS={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"authorization,apikey,content-type","Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"no-store","Content-Type":"application/json"};
const answer=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:CORS});
const env=(k:string)=>{const v=Deno.env.get(k);if(!v)throw Error("Server configuration unavailable");return v;};
const rest=async(path:string,init:RequestInit={})=>{
 const key=env("SUPABASE_SERVICE_ROLE_KEY");
 const r=await fetch(env("SUPABASE_URL")+"/rest/v1/"+path,{...init,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",...init.headers},signal:AbortSignal.timeout(25000)});
 if(!r.ok){if(r.status===409)throw Error("Revision conflict — refresh first");throw Error("Database HTTP "+r.status);}return r.json();
};
const str=(v:unknown)=>String(v??"").trim();
function cleanSources(value:any){
 if(!Array.isArray(value)||value.length<1||value.length>200)throw Error("Invalid source list");
 const ids=new Set<string>();
 return value.map(s=>{
  if(typeof s.id!=="string"||!s.id||s.id.length>300||ids.has(s.id)||!Array.isArray(s.records)||s.records.length>50000)throw Error("Invalid source");
  ids.add(s.id);const seen=new Set<string>();
  const records=s.records.map((raw:any)=>{
   const r=normalize(raw);if(!/^\d{6}$/.test(r.item)||!valid(r.ean,13)||seen.has(r.item))throw Error("Invalid or duplicate Item/EAN");
   seen.add(r.item);if(Object.values(r).some(v=>str(v).length>2000))throw Error("Field too long");
   return r;
  });
  let mapping;
  if(s.mapping){const m=s.mapping;if(!Number.isInteger(m.offset)||m.offset<0||m.offset>1000||typeof m.header!=="string"||m.header.length>50000||!m.map||typeof m.map!=="object")throw Error("Invalid mapping");
   const map=Object.fromEntries(Object.entries(m.map).filter(([k,v])=>FIELDS.includes(k)&&Number.isInteger(v)&&Number(v)>=0&&Number(v)<2000));
   if(!Number.isInteger(map.item)||!Number.isInteger(map.ean)||new Set(Object.values(map)).size!==Object.keys(map).length)throw Error("Invalid mapping");
   mapping={offset:m.offset,header:m.header,map,defaultBrand:str(m.defaultBrand),mixed:!!m.mixed,brandFromNames:!!m.brandFromNames};
  }
  return {id:s.id,name:str(s.name).slice(0,200),url:s.url?sheetLink(s.url).url:"",brand:str(s.brand).slice(0,100),year:/^20\d{2}$/.test(str(s.year))?str(s.year):"",captured:str(s.captured).slice(0,100),records,mapping};
 });
}
async function googleCall(url:string,token:string){const r=await fetch(url,{headers:{Authorization:"Bearer "+token},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error("Google HTTP "+r.status);return r.json();}
async function authorized(token:string,allowed:string,adminEmail:string){
 // Refuse all writes until the project owner configures its trusted client audiences.
 const audiences=str(allowed).split(/[;,\s]+/).filter(Boolean);
 if(!audiences.length)throw Error("Admin Google OAuth ยังไม่ได้ตั้งค่า Client ID ฝั่ง Server");
 const t=await fetch("https://oauth2.googleapis.com/tokeninfo?access_token="+encodeURIComponent(token),{signal:AbortSignal.timeout(10000)});
 if(!t.ok)return false;const info=await t.json();
 if(!audiences.includes(str(info.aud||info.audience||info.issued_to))||Number(info.expires_in)<=0)return false;
 const u=await googleCall("https://openidconnect.googleapis.com/v1/userinfo",token);
 return u.email_verified===true&&str(u.email).toLowerCase()===str(adminEmail).toLowerCase();
}
async function sheetRows(source:any,token:string){
 const [id,gid]=sheetLink(source.url).id.split(":");
 const base="https://sheets.googleapis.com/v4/spreadsheets/"+encodeURIComponent(id);
 const data=await googleCall(base+"?fields=sheets(properties(sheetId,title))",token);
 const tab=data.sheets?.find((x:any)=>String(x.properties.sheetId)===gid);
 if(!tab)throw Error("Sheet tab not found");
 const name="'"+tab.properties.title.replace(/'/g,"''")+"'";
 const v=await googleCall(base+"/values/"+encodeURIComponent(name)+"?valueRenderOption=FORMATTED_VALUE",token);
 return (v.values||[]).map((r:any[])=>r.map(str));
}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:CORS});
 if(req.method!=="POST")return answer({error:"Method not allowed"},405);
 try{
  const token=req.headers.get("Authorization")?.match(/^Bearer (.{20,3000})$/)?.[1];
  if(!token)return answer({error:"Google Admin authorization required"},401);
  const [state]=await rest("scb_catalog_private?select=revision,sources,allowed_client_id,allowed_admin_email&id=eq.true");
  if(!state?.allowed_client_id||!state?.allowed_admin_email)return answer({error:"Admin Google OAuth ยังไม่ได้ตั้งค่า Client ID ฝั่ง Server"},503);
  if(!await authorized(token,state.allowed_client_id,state.allowed_admin_email))return answer({error:"เฉพาะบัญชี Admin ที่ยืนยันแล้ว"},403);
  const text=await req.text();if(text.length>20000000)return answer({error:"Request too large"},413);
  const body=JSON.parse(text);
  if(body.action==="status")return answer({revision:state.revision});
  if(body.action==="load")return answer({revision:state.revision,sources:state.sources});
  if(body.action!=="publish"&&body.action!=="sync")return answer({error:"Unknown action"},400);
  if(body.expected!==undefined&&body.expected!==state.revision)return answer({error:"Revision conflict — refresh first"},409);
  let sources;
  if(body.action==="publish"){
   if(!Number.isSafeInteger(body.expected))return answer({error:"Expected revision required"},400);
   sources=cleanSources(body.sources);
  }else{
   sources=cleanSources(state.sources);let changes=0;let mapped=0;
   // No partial publication. A changed header, duplicate, missing item, or API error retains the entire previous revision.
   for(const s of sources){
    if(!s.url||!s.mapping)continue;mapped++;
    const m=s.mapping,rows=await sheetRows(s,token);
    if(headerKeys(rows[m.offset]||[])!==m.header)throw Error("Column Mapping changed — review in Admin");
    const data=inspectRows(rows.slice(m.offset),m.map,m.offset,m);
    if(data.issues.length||!data.records.length)throw Error("Invalid rows — review in Admin");
    for(const r of data.records)if(!r.brand&&m.defaultBrand)r.brand=m.defaultBrand;
    const delta=changedRecords(s.records,data.records);
    if(delta.removed)throw Error("Source rows removed — review in Admin");
    if(delta.added||delta.changed){s.records=data.records;s.captured=new Date().toISOString();changes+=delta.added+delta.changed;}
   }
   if(!mapped)return answer({error:"ยังไม่มี Google Sheet ที่ยืนยัน Column Mapping"},422);
   if(!changes)return answer({revision:state.revision,message:"ตรวจ Sheet แล้ว · ไม่มีรายการเปลี่ยน"});
  }
  const revision=await rest("rpc/scb_publish_catalog",{method:"POST",body:JSON.stringify({p_sources:sources,p_expected:state.revision})});
  return answer({revision,message:"ปรับข้อมูลกลางสำเร็จ"});
 }catch(e){return answer({error:e instanceof Error?e.message:"Request failed"},400);}
});
