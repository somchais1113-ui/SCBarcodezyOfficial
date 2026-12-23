// Isolated workstation service. Not for public/Vercel deployment.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createGdbClient} from './gdb-live.mjs';
const port=Number(process.env.SC_GDB_PORT||8768);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid SC_GDB_PORT');
const host='127.0.0.1',origin='http://'+host+':'+port;
const allow=new Set(['index.html','styles.css','app.mjs','core.mjs','mock-data.mjs','batch-core.mjs','batch-app.mjs','artwork-core.mjs','zip-store.mjs','bridge-adapter.mjs']);
let client=null,configuration='not-configured';
try{
  if(process.env.GDB_WEBSERVICE_URL&&process.env.GDB_USERNAME&&process.env.GDB_ACCESS_KEY){
    const fieldMap=process.env.GDB_FIELD_MAP?JSON.parse(await readFile(process.env.GDB_FIELD_MAP,'utf8')):{};
    client=createGdbClient({url:process.env.GDB_WEBSERVICE_URL,username:process.env.GDB_USERNAME,accessKey:process.env.GDB_ACCESS_KEY,fieldMap});
    configuration='configured';
  }
}catch(e){configuration=e?.code==='HTTPS_WEBSERVICE_REQUIRED'?'https-required':'configuration-error';}
if(process.argv.includes('--describe')||process.argv.includes('--map')){
  if(!client){console.error('GDB configuration not ready: '+configuration);process.exit(1);}
  try{const metadata=await client.describe();if(process.argv.includes('--map')){const {runMapWizard}=await import('./map-wizard.mjs');await runMapWizard(metadata);}else console.log(JSON.stringify(metadata,null,2));}
  catch(e){console.error('Metadata operation failed: '+(e.code||'MAPPING_FAILED'));process.exitCode=1;}
}else{
  let busy=false;
  const json=(res,status,payload)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(payload));};
  const server=http.createServer(async(req,res)=>{
    if(req.headers.host!==host+':'+port){json(res,403,{error:'HOST_NOT_ALLOWED'});return;}
    const path=req.url?.split('?')[0];
    if(path==='/api/gdb/status'&&req.method==='GET'){json(res,200,{configuration,ready:!!client,readOnly:true});return;}
    if(path?.startsWith('/api/gdb/')){
      if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-sc-gdb-client']!=='local-workbench'){json(res,403,{error:'ORIGIN_NOT_ALLOWED'});return;}
      if(!client){json(res,503,{error:'LIVE_NOT_CONFIGURED'});return;}
      if(busy){json(res,429,{error:'LOOKUP_BUSY'});return;}
      busy=true;
      try{
        const chunks=[];let length=0;
        for await(const chunk of req){length+=chunk.length;if(length>8192){json(res,413,{error:'REQUEST_TOO_LARGE'});return;}chunks.push(chunk);}
        const body=JSON.parse(Buffer.concat(chunks).toString()||'{}');
        if(path==='/api/gdb/check'){json(res,200,await client.check());return;}
        if(path==='/api/gdb/lookup'){json(res,200,await client.lookupMany(body.codes));return;}
        json(res,404,{error:'NOT_FOUND'});
      }catch(e){json(res,502,{error:typeof e?.code==='string'&&/^[A-Z_]{1,50}$/.test(e.code)?e.code:'LOOKUP_FAILED'});}
      finally{busy=false;}
      return;
    }
    const name=path==='/'?'index.html':path?.slice(1);
    if(req.method!=='GET'||!allow.has(name)){json(res,404,{error:'NOT_FOUND'});return;}
    try{
      const data=await readFile(fileURLToPath(new URL(name,import.meta.url)));
      res.writeHead(200,{'Content-Type':name.endsWith('.mjs')?'text/javascript; charset=utf-8':name.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; connect-src 'self'"});res.end(data);
    }catch{json(res,404,{error:'NOT_FOUND'});}
  });
  server.listen(port,host,()=>console.log('SC GDB Connect: '+origin+' (live: '+configuration+')'));
}
