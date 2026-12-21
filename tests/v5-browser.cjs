'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch();try{
fs.mkdirSync('qa-screenshots',{recursive:true});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));const base='http://127.0.0.1:8765/';
const checkEditorialSurface=async()=>{assert.equal(await page.locator('.v5-main>section.v5-wrap').evaluateAll(els=>els.filter(el=>getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)').length),0,'editorial sections must not inherit white card surfaces');};
const loadImages=async()=>{await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>{x.loading='eager';return x.decode().catch(()=>{})}))});assert.equal(await page.locator('img').evaluateAll(imgs=>imgs.filter(x=>!x.naturalWidth).length),0,'broken page images');};
const checkQuickLaunchCTA=async()=>{const buttons=page.locator('.v5-tool-actions .v5-btn');assert.equal(await buttons.count(),5);assert.ok(await buttons.evaluateAll(es=>es.every(e=>{const s=getComputedStyle(e);return s.backgroundColor==='rgb(255, 105, 0)'&&s.color==='rgb(255, 255, 255)'&&parseFloat(s.fontSize)>=(innerWidth<=790?14:16)&&parseInt(s.fontWeight)>=700&&e.getBoundingClientRect().height>=44})), 'All five Quick Launch CTAs must match in both themes');};
await page.goto(base,{waitUntil:'load'});await page.locator('#sc-language-button').waitFor();
assert.equal(await page.locator('.v5-tool').count(),4);
const customCTA=page.locator('#brand-hero .v5-custom-cta'),barcodeTab=page.locator('#hero-tab-barcode'),customTab=page.locator('#hero-tab-custom'),auto=page.locator('.v5-hero-auto');
assert.equal(await customCTA.getAttribute('href'),'https://somchais1113-ui.github.io/Sccustom/');
assert.equal(await customCTA.getAttribute('target'),'_blank');
assert.equal(await page.locator('.v5-barcode-cta').getAttribute('href'),'#production-workspace');
assert.equal(await barcodeTab.getAttribute('aria-selected'),'true');
assert.equal(await auto.getAttribute('aria-pressed'),'false');
assert.equal(await page.locator('#brand-hero .v5-hero-panel:not([inert])').count(),1);
assert.equal(await page.locator('#brand-hero .v5-hero-panel .v5-actions a').count(),2);
assert.equal(await page.locator('#brand-hero .v5-custom-scene').getAttribute('src'),'assets/v5/sccustom-hero-reference.webp');
assert.equal(await page.locator('#brand-hero .v5-process span').count(),8);
const checkHero=async()=>{assert.ok(await page.locator('#brand-hero .v5-custom-art').evaluate(el=>{const img=el.querySelector('img'),b=el.getBoundingClientRect(),r=img.getBoundingClientRect();return getComputedStyle(el).overflow==='hidden'&&Math.abs(r.right-b.right)<1&&Math.abs(r.height-b.height)<1&&Math.abs((r.width-b.width)/r.width*img.naturalWidth-912)<3&&img.naturalWidth===2048&&img.naturalHeight===671}),'Hero must display only the approved right-side scene');assert.ok(await page.locator('#brand-hero .v5-hero-panel').evaluateAll(es=>Math.abs(es[0].getBoundingClientRect().height-es[1].getBoundingClientRect().height)<1),'Hero stages must share a fixed responsive height')};
await barcodeTab.focus();await page.keyboard.press('ArrowRight');assert.equal(await customTab.getAttribute('aria-selected'),'true');assert.equal(await page.locator('#hero-panel-barcode').getAttribute('aria-hidden'),'true');
await page.keyboard.press('ArrowLeft');assert.equal(await barcodeTab.getAttribute('aria-selected'),'true');
await auto.click();assert.equal(await auto.getAttribute('aria-pressed'),'true');
await page.waitForFunction(()=>document.querySelector('#hero-tab-custom').getAttribute('aria-selected')==='true',null,{timeout:12000});
await auto.click();assert.equal(await auto.getAttribute('aria-pressed'),'false');
await barcodeTab.click();
// V5.0.1: the original four motion previews must be visible without hover.
assert.equal(await page.locator('.v5-tool-media > img').count(),0);
assert.equal(await page.locator('.v5-tool-media [data-motion]').count(),4);
assert.equal(await page.locator('.v5-tool-media .module-visual').evaluateAll(es=>es.filter(e=>getComputedStyle(e).opacity==='1'&&e.getBoundingClientRect().height>0).length),4);
await page.emulateMedia({reducedMotion:'no-preference'});
await page.locator('.v5-tools').scrollIntoViewIfNeeded();
const motion=page.locator('.v5-tool-media [data-motion]');
const before=await motion.evaluateAll(es=>es.map(e=>e.innerHTML));
await page.waitForFunction(prev=>Array.from(document.querySelectorAll('.v5-tool-media [data-motion]')).every((e,i)=>e.innerHTML!==prev[i]),before,{timeout:15000});
await page.emulateMedia({reducedMotion:'reduce'});
await page.evaluate(()=>window.scrollTo(0,0));

await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>{x.loading='eager';return x.decode().catch(()=>{})}))});
assert.equal(await page.locator('img').evaluateAll(imgs=>imgs.filter(x=>!x.naturalWidth).length),0,'broken homepage images');
for(const [w,h] of [[1440,900],[1024,768],[430,932],[360,800]]){await page.setViewportSize({width:w,height:h});await page.mouse.move(0,0);await checkQuickLaunchCTA();await checkHero();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+w);await page.screenshot({path:'qa-screenshots/home-'+w+'.png',fullPage:true});await customTab.click();assert.equal(await customTab.getAttribute('aria-selected'),'true');await checkHero();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'custom horizontal overflow '+w);if(w===1440||w===430)await page.screenshot({path:'qa-screenshots/home-custom-'+w+'.png',fullPage:true});await barcodeTab.click();}
await page.setViewportSize({width:1440,height:900});await page.locator('.home-theme-toggle').click();assert.equal(await page.locator('html').getAttribute('data-home-theme'),'dark');await checkEditorialSurface();await checkQuickLaunchCTA();await page.screenshot({path:'qa-screenshots/home-dark.png',fullPage:true});await customTab.click();await page.screenshot({path:'qa-screenshots/home-custom-dark.png',fullPage:true});
await page.locator('#sc-language-button').click();await page.locator('[data-lang=en]').click();assert.equal(await page.locator('html').getAttribute('lang'),'en');assert.equal(await page.locator('.v5-custom-description').textContent(),"Choose pen colors, place your logo and prepare production-ready artwork.");await barcodeTab.click();assert.equal(await page.locator('.v5-barcode-description').textContent(),"Generate barcodes, edit labels, design cartons and arrange sticker sheets for production-ready artwork.");await page.goto(base+'about.html');assert.equal(await page.locator('html').getAttribute('data-home-theme'),'dark');assert.equal(await page.locator('html').getAttribute('lang'),'en');await loadImages();await checkEditorialSurface();await page.screenshot({path:'qa-screenshots/about-dark.png',fullPage:true});
for(const [p,sel] of [['barcode.html','#label-container'],['barcode.html?mode=batch','#batchModeBtn'],['studio.html','#imageFile'],['carton.html','#sheet'],['sticker.html','#sheet']]){await page.goto(base+p,{waitUntil:'load'});assert.equal(await page.locator(sel).count(),1,p);await page.screenshot({path:'qa-screenshots/'+p.replace(/[^a-z0-9]/gi,'-')+'.png'});console.log('Browser entry OK: '+p)}
assert.deepEqual(errors,[]);console.log('V5 browser layout, theme, locale and all tool entry checks passed.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
