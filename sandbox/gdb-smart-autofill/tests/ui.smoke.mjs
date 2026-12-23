import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');

const root=fileURLToPath(new URL('../',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname==='/'?'index.html':decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1));
  const f=path.resolve(root,name);
  if(!f.startsWith(root)){res.writeHead(403).end();return;}
  try{const data=await readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(data);}
  catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try {
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const go=async()=>{await page.goto('http://127.0.0.1:'+server.address().port);await page.locator('#result').waitFor({state:'visible'});};
  const val=id=>page.locator('#'+id).textContent();
  await go();
  assert.equal(await val('title'),'DEMO GEL 0.5 BLUE');
  assert.equal(await val('qty'),'120');
  assert.equal(await val('location'),'CHN');
  assert.equal(await val('requests'),'1');
  assert.equal(await page.locator('#copy').isEnabled(),true);
  await page.screenshot({path:process.env.SCREENSHOT_DESKTOP||'/tmp/gdb-smart-desktop.png',fullPage:true});
  await page.locator('[data-level="4"]').click();assert.equal(await val('qty'),'1,200');assert.equal(await val('requests'),'1');
  await page.locator('[data-level="2"]').click();assert.equal(await val('qty'),'12');assert.equal(await val('requests'),'1');
  await page.locator('#lot').fill('demo-lot');
  await page.locator('#item-code').fill('000205');assert.equal(await page.locator('#result').isVisible(),false);
  await page.locator('#lookup').click();await page.locator('#result').waitFor({state:'visible'});
  assert.equal(await val('result-item'),'000205');assert.equal(await val('location'),'THA');
  assert.equal(await page.locator('#lot').inputValue(),'');
  await page.locator('[data-level="3"]').click();assert.equal(await val('gtin'),'—');assert.equal(await val('qty'),'—');
  assert.equal(await page.locator('#copy').isEnabled(),false);
  await page.locator('[data-level="4"]').click();assert.equal(await val('qty'),'144');assert.equal(await page.locator('#gw').inputValue(),'4.2');
  await page.locator('[data-item="FI800003"]').click();assert.equal(await page.locator('#copy').isEnabled(),false);
  await page.locator('[data-item="800404"]').click();await page.locator('[data-level="3"]').click();assert.equal(await page.locator('#copy').isEnabled(),false);
  await page.locator('#item-code').fill('999999');await page.locator('#item-code').press('Enter');
  assert.equal(await val('lookup-status'),'ไม่พบสินค้า');assert.equal(await page.locator('#result').isVisible(),false);
  await page.setViewportSize({width:390,height:844});await go();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:process.env.SCREENSHOT_MOBILE||'/tmp/gdb-smart-mobile.png',fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('UI smoke PASS: desktop + mobile, level changes, lookup count, leading zero, stale reset, unavailable level, inactive, incomplete, not found; no page errors.');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
