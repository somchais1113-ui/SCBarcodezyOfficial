
const assert=require("node:assert/strict"),{chromium}=require("playwright"),{core,config,rows,log,start}=require("./direct-master-fixture.cjs");
const root=process.env.DIRECT_TEST_URL||"http://127.0.0.1:8765/",scope="openid email https://www.googleapis.com/auth/spreadsheets.readonly";
(async()=>{const browser=await chromium.launch();try{
 const p=await browser.newPage({viewport:{width:1400,height:900}});let calls=[],revStatus="ACTIVE",errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 await p.route("https://accounts.google.com/gsi/client",r=>r.fulfill({contentType:"text/javascript",body:"window.google={accounts:{oauth2:{initTokenClient:function(o){return {requestAccessToken:function(){o.callback({access_token:'SYNTHETIC_TEST_TOKEN',scope:"+JSON.stringify(scope)+",expires_in:3600})}}},revoke:function(t,f){f()}}}};"}));
 await p.route("https://openidconnect.googleapis.com/v1/userinfo",r=>r.fulfill({json:{email:config.ownerEmail,email_verified:true}}));
 await p.route("https://sheets.googleapis.com/**",r=>{const u=new URL(r.request().url());assert.ok(u.pathname.includes(config.sourceId));assert.equal(r.request().method(),"GET");assert.equal(r.request().headers().authorization,"Bearer SYNTHETIC_TEST_TOKEN");const ranges=u.searchParams.getAll("ranges");calls.push(ranges);
 if(ranges.length===2){assert.deepEqual(ranges,["'SYNC_LOG'!A1:N","'PRODUCT_MASTER'!A1:X1"]);const l=log();l[1][2]=revStatus;return r.fulfill({json:{valueRanges:[{values:l},{values:[core.masterHeaders]}]}});}
 assert.deepEqual(ranges,["'PRODUCT_MASTER'!A"+start+":X"+(start+99)]);return r.fulfill({json:{valueRanges:[{values:rows}]}});
 });
 await p.goto(root+"?workspace=direct-company-pilot");await p.locator("#direct-preview-badge").filter({hasText:"พร้อม 4/4"}).waitFor({timeout:40000});
 const top=p.locator("#production-workspace");await top.locator("textarea").fill(JSON.stringify(config));await top.locator("#scb-remember-owner-setup").check();await top.getByRole("button",{name:"เตรียมเชื่อมต่อ"}).click();await top.getByRole("button",{name:"เข้าสู่ระบบบริษัท"}).click();await top.getByText(/100 สินค้า · 100 EAN · Master/).waitFor();
 assert.equal(calls.length,2,"Only log/header and bounded active range");assert.deepEqual(JSON.parse(await p.evaluate(()=>localStorage.getItem("SCBarcodezyOwnerMasterSetup_v1"))),config);assert.equal(await p.evaluate(()=>JSON.stringify(localStorage).includes("SYNTHETIC_TEST_TOKEN")),false);
 await p.locator(".v5-tool-actions .v5-btn").nth(1).click();const panel=p.locator("#direct-preview-panel"),frame=p.frameLocator('iframe[title="Barcode Generator — test"]');await frame.locator("#directCatalogStatus").filter({hasText:"100 สินค้า"}).waitFor();
 const timing=[];for(const offset of [0,10,20]){const t=performance.now();await frame.locator("#batchGtin13List").fill(rows.slice(offset,offset+10).map(r=>r[1]).join("\t"));await frame.locator("#directBatchStatus").filter({hasText:"10 รายการ · ผ่าน 10 · ระงับ 0"}).waitFor();const expected=Array.from({length:10},(_,i)=>String(offset+i+1)).join("\n");await p.waitForFunction(expected=>document.querySelector('iframe[title="Barcode Generator — test"]')?.contentDocument?.querySelector("#batchQtyList")?.value===expected,expected,{timeout:10000});assert.equal(await frame.locator("#batchQtyList").inputValue(),expected);timing.push(Math.round(performance.now()-t));}
 const hundredStart=performance.now();await frame.locator("#batchGtin13List").fill(rows.map(r=>r[1]).join("\n"));await frame.locator("#directBatchStatus").filter({hasText:"100 รายการ · ผ่าน 100 · ระงับ 0"}).waitFor();assert.equal(await frame.locator("#batchQtyList").inputValue(),rows.map((_,i)=>String(i+1)).join("\n"));const hundredMs=Math.round(performance.now()-hundredStart);assert.equal(calls.length,2,"Lookup uses loaded master, no Sheets per code");
 console.log("Master synthetic timing: 10-code fill-to-verified UI ms = "+timing.join(",")+", 100-code = "+hundredMs+" ms; includes Playwright overhead, no Google network latency.");
 await frame.locator("#batchGtin13List").fill(rows.slice(0,10).map(r=>r[1]).join("\t"));await frame.locator("#directBatchStatus").filter({hasText:"10 รายการ · ผ่าน 10 · ระงับ 0"}).waitFor();
 const {execFileSync}=require("node:child_process");await p.waitForFunction(expected=>document.querySelector('iframe[title="Barcode Generator — test"]')?.contentDocument?.querySelector("#batchQtyList")?.value===expected,rows.slice(0,10).map((_,i)=>String(i+1)).join("\n"),{timeout:10000});
 const [dl]=await Promise.all([p.waitForEvent("download",{timeout:20000}),frame.getByRole("button",{name:"SVG แปลงอักษรเป็นเส้น · ZIP",exact:true}).click()]);const file=await dl.path();assert.ok(file);assert.ok(dl.suggestedFilename().endsWith("_X10.zip"));execFileSync("unzip",["-t",file]);const members=execFileSync("unzip",["-Z1",file],{encoding:"utf8"}).trim().split("\n");assert.equal(members.length,10);assert.ok(members.every(x=>x.endsWith(".svg")));for(const member of members){const svg=execFileSync("unzip",["-p",file,member],{encoding:"utf8"});assert.match(svg,/<svg\b/);assert.doesNotMatch(svg,/<text\b/);}console.log("SYNTHETIC MASTER DOWNLOAD: actual 10-entry SVG outlined ZIP downloaded; archive integrity and no live text verified.");
 await panel.locator("button").click();revStatus="STAGED";await top.getByRole("button",{name:"ตรวจข้อมูลล่าสุด"}).click();await top.getByText(/หยุดการใช้งาน: ไม่มี Revision/).waitFor();assert.equal(calls.length,3,"Staged revision never fetched");
 await p.locator(".v5-tool-actions .v5-btn").nth(1).click();await top.locator("#direct-company-login-hint").waitFor();assert.equal(await panel.isHidden(),true);await p.waitForFunction(()=>document.querySelector('iframe[title="Barcode Generator — test"]')?.contentDocument?.querySelector("#directBatchStatus")?.textContent.includes("10 รายการ · ผ่าน 0 · ระงับ 10"));assert.equal(await p.evaluate(()=>document.querySelector('iframe[title="Barcode Generator — test"]').contentDocument.querySelector('button[onclick="downloadBatchZip(\'svg\')"]').disabled),true);assert.deepEqual(errors,[]);
 console.log("Master direct mocked browser: 100 items, 10/10 batch, zero per-code network calls, STAGED blocks exports. NOT real OAuth.");
 revStatus="ACTIVE";await top.getByRole("button",{name:"ออกจากระบบ"}).click();
 await p.goto(root+"barcode.html?workspace=internal&mode=batch");await p.waitForURL(/workspace=direct-company-pilot&open=barcode&mode=batch/);await top.getByRole("button",{name:"เข้าสู่ระบบบริษัท"}).waitFor();
 
 await top.getByRole("button",{name:"เข้าสู่ระบบบริษัท"}).click();await top.getByText(/100 สินค้า · 100 EAN · Master/).waitFor();await p.waitForFunction(()=>document.querySelector("#direct-preview-panel")?.dataset?.mode==="batch"&&!document.querySelector("#direct-preview-panel").hidden);await frame.locator("#directCatalogStatus").filter({hasText:"100 สินค้า"}).waitFor();assert.equal(await p.evaluate(()=>JSON.stringify(localStorage).includes("SYNTHETIC_TEST_TOKEN")),false);
 await panel.locator("button").click();await top.getByRole("button",{name:"ลืมการตั้งค่าบนเครื่องนี้"}).click();assert.equal(await p.evaluate(()=>localStorage.getItem("SCBarcodezyOwnerMasterSetup_v1")),null);assert.deepEqual(errors,[]);console.log("OWNER DEVICE SETUP: opt-in metadata only; official internal URL resumes batch after Google sign-in; forget removes setup; no token persisted. Synthetic QA only.");
}finally{await browser.close();}})().then(concurrentSyntheticCatalogQA).then(hubBridgeQA).catch(e=>{console.error(e);process.exitCode=1});

async function concurrentSyntheticCatalogQA(){
 const http=require("node:http"),{createHash}=require("node:crypto");
 const sum=s=>{let n=0;for(let i=s.length-1,j=0;i>=0;i--,j++)n+=Number(s[i])*(j%2?1:3);return s+(10-n%10)%10;};
 const data=Array.from({length:511},(_,i)=>{const row=rows[0].slice(),item=String(i+1).padStart(6,"0"),ean=sum("200000"+item);row[1]=item;row[2]=ean;row[7]="Synthetic product "+item;row[16]=sum("3"+ean.slice(0,-1));row[17]=String(i+1);row[23]="1:"+String(i+2);return row;});
 const digest=createHash("sha256").update(JSON.stringify(data)).digest("base64url"), pointerLog=log();
 pointerLog[1][4]=pointerLog[1][5]=pointerLog[1][10]=String(data.length);pointerLog[1][13]=digest;
 let calls=0,active=0,peak=0;
 const server=http.createServer((req,res)=>{calls++;active++;peak=Math.max(peak,active);const value=req.url==="/header"?{log:pointerLog,heads:[core.masterHeaders]}:req.url==="/rows"?{data}:null;setTimeout(()=>{res.writeHead(value?200:404,{"Content-Type":"application/json"});res.end(JSON.stringify(value));active--;},30);});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 try {
  const url="http://127.0.0.1:"+server.address().port, started=performance.now();
  const results=await Promise.all(Array.from({length:50},async(_,session)=>{
   const t=performance.now(), home=await fetch(root);assert.equal(home.status,200);await home.text();
   const h=await (await fetch(url+"/header")).json(), p=core.masterPointer(h.log,h.heads,{minItems:511});
   const b=await (await fetch(url+"/rows")).json();assert.equal(createHash("sha256").update(JSON.stringify(b.data)).digest("base64url"),p.hash);
   const catalog=core.masterBuild(b.data,p),map=new Map(catalog.rows.map(r=>[r.item,r]));
   const warm=performance.now();for(let i=0;i<100;i++){const expected=data[(session*7+i)%data.length],actual=map.get(expected[1]);assert.equal(actual.ean,expected[2]);assert.equal(actual.levels[3].gtin,expected[16]);assert.equal(actual.levels[3].qty,expected[17]);}return {load:performance.now()-t,lookup:performance.now()-warm};
  }));
  assert.equal(calls,100,"Two mock data reads per client, no per-item reads");
  const percentile=(xs,p)=>Math.round(xs.slice().sort((a,b)=>a-b)[Math.ceil(xs.length*p)-1]*100)/100;
  console.log("SYNTHETIC CONCURRENCY: 50/50 parallel HTTP clients, 511 items, 5000/5000 validated lookup records, 100 mock data reads, peak "+peak+" concurrent mock requests; load p50/p95 ms "+percentile(results.map(r=>r.load),.5)+"/"+percentile(results.map(r=>r.load),.95)+"; lookup p50/p95 ms "+percentile(results.map(r=>r.lookup),.5)+"/"+percentile(results.map(r=>r.lookup),.95)+"; whole test "+Math.round(performance.now()-started)+"ms. Local static HTTP + mock Sheets, not 50 browsers or live Google OAuth.");
 }finally{await new Promise(resolve=>server.close(resolve))}
}

async function hubBridgeQA(){
 const b=await chromium.launch();try{
 const context=await b.newContext(), parent=await context.newPage(), nonce="a".repeat(32), allowed="https://sccustom.vercel.app", childOrigin=new URL(root).origin;
 await context.route(allowed+"/bridge-fixture",r=>r.fulfill({contentType:"text/html",body:`<button id="open">Open workspace</button><script>window.messages=[];window.addEventListener("message",e=>{if(e.origin===${JSON.stringify(childOrigin)}&&e.source===window.child)window.messages.push(e.data);});document.getElementById("open").onclick=()=>{window.child=window.open(${JSON.stringify(root+"?workspace=direct-company-pilot&hub=sccustom")},"SCBarcodezyCompanyWorkspace");};window.send=(action,mode,nonce)=>window.child.postMessage({type:"SCB_HUB_COMMAND",action,mode,nonce},${JSON.stringify(childOrigin)});</script>`}));
 await context.route("https://accounts.google.com/gsi/client",r=>r.fulfill({contentType:"text/javascript",body:"window.google={accounts:{oauth2:{initTokenClient:function(o){return {requestAccessToken:function(){o.callback({access_token:'SYNTHETIC_TEST_TOKEN',scope:"+JSON.stringify(scope)+",expires_in:3600})}}},revoke:function(t,f){f()}}}};"}));
 await context.route("https://openidconnect.googleapis.com/v1/userinfo",r=>r.fulfill({json:{email:config.ownerEmail,email_verified:true}}));
 await context.route("https://sheets.googleapis.com/**",r=>{const ranges=new URL(r.request().url()).searchParams.getAll("ranges");return r.fulfill({json:{valueRanges:ranges.length===2?[{values:log()},{values:[core.masterHeaders]}]:[{values:rows}]}})});
 await parent.goto(allowed+"/bridge-fixture");const [child]=await Promise.all([parent.waitForEvent("popup"),parent.locator("#open").click()]);await child.locator("#direct-preview-badge").filter({hasText:"พร้อม 4/4"}).waitFor({timeout:40000});
 await parent.evaluate(n=>window.send("hello","single",n),nonce);await parent.waitForFunction(()=>window.messages.some(x=>x.type==="SCB_HUB_STATUS"&&x.ready===false));
 const top=child.locator("#production-workspace"),panel=child.locator("#direct-preview-panel");
 await parent.evaluate(n=>window.send("barcode","batch",n),nonce);await top.locator("#direct-company-login-hint").waitFor();assert.equal(await panel.isHidden(),true);
 await top.locator("textarea").fill(JSON.stringify(config));await top.getByRole("button",{name:"เตรียมเชื่อมต่อ"}).click();await top.getByRole("button",{name:"เข้าสู่ระบบบริษัท"}).click();
 await child.waitForFunction(()=>document.querySelector("#direct-preview-panel")?.dataset.mode==="batch"&&!document.querySelector("#direct-preview-panel").hidden);
 await parent.waitForFunction(()=>window.messages.some(x=>x.type==="SCB_HUB_STATUS"&&x.ready===true));
 let messages=await parent.evaluate(()=>window.messages);assert.ok(messages.every(x=>Object.keys(x).sort().join(",")==="nonce,ready,type"&&x.nonce===nonce));
 await parent.evaluate(()=>window.send("master","single","b".repeat(32)));assert.equal(await panel.isVisible(),true);
 await parent.evaluate(n=>window.send("master","single",n),nonce);await panel.waitFor({state:"hidden"});await top.locator("#direct-company-master").waitFor();
 await parent.evaluate(n=>window.send("barcode","single",n),nonce);await child.waitForFunction(()=>document.querySelector("#direct-preview-panel")?.dataset.mode==="single"&&!document.querySelector("#direct-preview-panel").hidden);
 await parent.evaluate(n=>window.send("signout","single",n),nonce);await panel.waitFor({state:"hidden"});await parent.waitForFunction(()=>window.messages.at(-1)?.ready===false);
 console.log("HUB BRIDGE: exact opener and origin; nonce validated; no catalog or token crossing boundary; pre-auth blocked; selected Batch/Single reused; signout clears.");
 }finally{await b.close();}
}
