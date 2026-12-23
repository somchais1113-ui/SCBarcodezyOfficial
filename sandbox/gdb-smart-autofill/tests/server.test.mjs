import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import net from 'node:net';
import {fileURLToPath} from 'node:url';
test('loopback workbench serves static UI, blocks cross-origin requests and does not expose config files',async()=>{
  const probe=net.createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));
  const port=probe.address().port;await new Promise(r=>probe.close(r));
  const env={...process.env,SC_GDB_PORT:String(port)};for(const k of ['GDB_WEBSERVICE_URL','GDB_USERNAME','GDB_ACCESS_KEY','GDB_FIELD_MAP'])delete env[k];
  const child=spawn(process.execPath,[fileURLToPath(new URL('../server.mjs',import.meta.url))],{env,stdio:['ignore','pipe','pipe']});
  try{
    await Promise.race([once(child.stdout,'data'),new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('listen timeout')),3000);t.unref();})]);
    const base='http://127.0.0.1:'+port;
    const home=await fetch(base);assert.equal(home.status,200);assert.match(await home.text(),/Batch Lookup/);
    const status=await (await fetch(base+'/api/gdb/status')).json();assert.equal(status.ready,false);assert.equal(status.readOnly,true);
    const external=await fetch(base+'/api/gdb/lookup',{method:'POST',headers:{Origin:'https://example.invalid','X-SC-GDB-Client':'local-workbench'},body:'{}'});assert.equal(external.status,403);
    const local=await fetch(base+'/api/gdb/lookup',{method:'POST',headers:{Origin:base,'X-SC-GDB-Client':'local-workbench'},body:'{}'});assert.equal(local.status,503);
    assert.equal((await fetch(base+'/field-map.example.json')).status,404);
    assert.equal((await fetch(base+'/gdb-live.mjs')).status,404);
    assert.equal((await fetch(base+'/artwork-core.mjs')).status,200);
  }finally{child.kill();await once(child,'exit');}
});
