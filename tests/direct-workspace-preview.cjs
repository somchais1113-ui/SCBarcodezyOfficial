const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const base=process.env.DIRECT_TEST_URL||'http://127.0.0.1:8765/';
 const errors=[],remote=[],loads=new Map();page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))remote.push(r.url());if(r.resourceType()==='document')loads.set(r.url(),(loads.get(r.url())||0)+1);});
 // Existing landing doesn't activate preview without opt-in.
 await page.goto(base);assert.equal(await page.locator('#direct-preview-panel').count(),0);
 await page.goto(base+'?workspace=direct-preview',{waitUntil:'domcontentloaded'});await page.locator('#direct-preview-badge').filter({hasText:'พร้อม 4/4'}).waitFor({timeout:40000});
 const panel=page.locator('#direct-preview-panel'),actions=page.locator('.v5-tool-actions .v5-btn');
 const click=async (i,key,mode)=>{await actions.nth(i).click();await panel.locator('.direct-status').filter({hasText:'พร้อมใช้งาน'}).waitFor({timeout:10000});assert.equal(await panel.getAttribute('data-tool'),key);assert.equal(await panel.getAttribute('data-mode'),mode);let ms=Number(await panel.getAttribute('data-click-ms'));assert.ok(ms<2000,`Warm selection took ${ms}ms`);assert.ok(page.url().includes('workspace=direct-preview'));return ms;};
 const times=[];
 times.push(await click(0,'barcode.html','single'));
 const frame=page.frameLocator('iframe[title="Barcode Generator — test"]');
 assert.equal(await frame.locator('#gtin13').inputValue(),'');
 await frame.locator('#gtin13').fill('000101');await frame.locator('#title').evaluate(e=>e.value).then(x=>{/* update debounce */});
 await frame.locator('#label-container > svg').waitFor();assert.equal(await frame.locator('#title').inputValue(),'TEST ONLY – NOT FOR PRINT');
 let docLoads=loads.get(base+'barcode.html?workspace=direct-preview');
 await panel.locator('button').click();
 times.push(await click(1,'barcode.html','batch'));
 assert.equal(await frame.locator('#batchModeBtn').getAttribute('aria-pressed'),'true');
 const batch=frame.locator('#batchGtin13List');await batch.fill('000101\t000102, 000103\n000104 000105\n000106\n000107;000108\n000109\n000110');await frame.locator('#directBatchStatus').filter({hasText:'10 รายการ · ผ่าน 10 · ระงับ 0'}).waitFor();assert.equal(await frame.locator('#batchThumbs button').count(),10);
 const zip=frame.locator('button[onclick="downloadBatchZip(\'svg\')"]');assert.equal(await zip.isEnabled(),true);
 const download=page.waitForEvent('download',{timeout:10000});await zip.click();const file=await download;assert.ok(file.suggestedFilename().endsWith('.zip'));assert.equal(await file.failure(),null);
 await batch.fill('000101,000000');await frame.locator('#directBatchStatus').filter({hasText:'2 รายการ · ผ่าน 1 · ระงับ 1'}).waitFor();assert.equal(await zip.isDisabled(),true);
 await panel.locator('button').click();
 for(const [i,key] of [[2,'studio.html'],[3,'carton.html'],[4,'sticker.html']]){times.push(await click(i,key,'single'));await panel.locator('iframe.current').waitFor();await panel.locator('button').click();}
 times.push(await click(0,'barcode.html','single'));assert.equal(await frame.locator('#gtin13').inputValue(),'000101');assert.equal(loads.get(base+'barcode.html?workspace=direct-preview'),docLoads,'generator should not reload');
 const scriptCalls=remote.filter(x=>/script.google.com|googleusercontent.com|supabase.co|sheets.googleapis.com/.test(x));assert.deepEqual(scriptCalls,[]);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({warmClicksMs:times,syntheticBatch:10,download:file.suggestedFilename(),generatorDocumentLoads:docLoads,externalCatalogCalls:scriptCalls.length,others:3}));
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
