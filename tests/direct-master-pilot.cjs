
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
 const top=p.locator("#production-workspace");await top.locator("textarea").fill(JSON.stringify(config));await top.getByRole("button",{name:"เตรียมเชื่อมต่อ"}).click();await top.getByRole("button",{name:"เข้าสู่ระบบบริษัท"}).click();await top.getByText(/100 สินค้า · 100 EAN · Master/).waitFor();
 assert.equal(calls.length,2,"Only log/header and bounded active range");
 await p.locator(".v5-tool-actions .v5-btn").nth(1).click();const panel=p.locator("#direct-preview-panel"),frame=p.frameLocator('iframe[title="Barcode Generator — test"]');await frame.locator("#directCatalogStatus").filter({hasText:"100 สินค้า"}).waitFor();
 const timing=[];for(const offset of [0,10,20]){const t=performance.now();await frame.locator("#batchGtin13List").fill(rows.slice(offset,offset+10).map(r=>r[1]).join("\t"));await frame.locator("#directBatchStatus").filter({hasText:"10 รายการ · ผ่าน 10 · ระงับ 0"}).waitFor();const expected=Array.from({length:10},(_,i)=>String(offset+i+1)).join("\n");await p.waitForFunction(expected=>document.querySelector('iframe[title="Barcode Generator — test"]')?.contentDocument?.querySelector("#batchQtyList")?.value===expected,expected,{timeout:10000});assert.equal(await frame.locator("#batchQtyList").inputValue(),expected);timing.push(Math.round(performance.now()-t));}
 const hundredStart=performance.now();await frame.locator("#batchGtin13List").fill(rows.map(r=>r[1]).join("\n"));await frame.locator("#directBatchStatus").filter({hasText:"100 รายการ · ผ่าน 100 · ระงับ 0"}).waitFor();assert.equal(await frame.locator("#batchQtyList").inputValue(),rows.map((_,i)=>String(i+1)).join("\n"));const hundredMs=Math.round(performance.now()-hundredStart);assert.equal(calls.length,2,"Lookup uses loaded master, no Sheets per code");
 console.log("Master synthetic timing: 10-code fill-to-verified UI ms = "+timing.join(",")+", 100-code = "+hundredMs+" ms; includes Playwright overhead, no Google network latency.");
 await frame.locator("#batchGtin13List").fill(rows.slice(0,10).map(r=>r[1]).join("\t"));await frame.locator("#directBatchStatus").filter({hasText:"10 รายการ · ผ่าน 10 · ระงับ 0"}).waitFor();
 await panel.locator("button").click();revStatus="STAGED";await top.getByRole("button",{name:"ตรวจข้อมูลล่าสุด"}).click();await top.getByText(/หยุดการใช้งาน: ไม่มี Revision/).waitFor();assert.equal(calls.length,3,"Staged revision never fetched");
 await p.locator(".v5-tool-actions .v5-btn").nth(1).click();await frame.locator("#directBatchStatus").filter({hasText:"10 รายการ · ผ่าน 0 · ระงับ 10"}).waitFor();assert.equal(await frame.locator('button[onclick="downloadBatchZip(\'svg\')"]').isDisabled(),true);assert.deepEqual(errors,[]);
 console.log("Master direct mocked browser: 100 items, 10/10 batch, zero per-code network calls, STAGED blocks exports. NOT real OAuth.");
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
