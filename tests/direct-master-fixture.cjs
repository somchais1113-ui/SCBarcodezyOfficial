
const core=require('../assets/js/direct-sheets-core.js'),{createHash}=require('node:crypto');
const check=s=>{let n=0;for(let i=s.length-1,j=0;i>=0;i--,j++)n+=Number(s[i])*(j%2?1:3);return s+(10-n%10)%10;};
const config={format:"master-v1",clientId:"12345-synthetic.apps.googleusercontent.com",sourceId:"SYNTHETIC_ONLY_MASTER_DATA_123",ownerEmail:"synthetic-owner@dhas.com",minItems:100};
const revision="synthetic-rev-01",start=520,stamp=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,19).replace("T"," ");
const rows=Array.from({length:100},(_,i)=>{const item=String(i+1).padStart(6,"0"),ean=check("200000"+item);return [revision,item,ean,"unique-ean","QUANTUM","TEST ONLY","สินค้าจำลอง","Synthetic product "+item,"","THA","","","REVIEW","","","REVIEW",check("3"+ean.slice(0,-1)),String(i+1),"READY","","","REVIEW","READY","1:"+String(i+2)];});
const hash=()=>createHash("sha256").update(JSON.stringify(rows)).digest("base64url");
const log=()=>[core.logHeaders,[stamp(),revision,"ACTIVE","synthetic-source-hash",String(rows.length),String(rows.length),"5","9","0","0",String(rows.length),"Synthetic only",String(start),hash()]];
module.exports={core,config,rows,log,start,revision,stamp};
