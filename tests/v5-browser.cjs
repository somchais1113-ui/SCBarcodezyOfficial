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
const customCTA=page.locator('#brand-hero .v5-custom-cta'),barcodeCTA=page.locator('#brand-hero .v5-barcode-cta');
assert.equal(await customCTA.getAttribute('href'),'https://somchais1113-ui.github.io/Sccustom/');
assert.equal(await customCTA.getAttribute('target'),'_blank');
assert.equal(await customCTA.getAttribute('rel'),'noopener noreferrer');
assert.equal(await barcodeCTA.getAttribute('href'),'#production-workspace');
assert.equal(await page.locator('#brand-hero [role="tab"],#brand-hero .v5-hero-auto').count(),0);
const checkHero=async()=>{const cards=page.locator('#brand-hero .v5-product-card');assert.equal(await cards.count(),2);assert.ok(await barcodeCTA.isVisible());assert.ok(await customCTA.isVisible());assert.ok(await cards.evaluateAll(es=>{const [a,b]=es.map(e=>e.getBoundingClientRect());return innerWidth>790?Math.abs(a.top-b.top)<1&&Math.abs(a.width-b.width)<1&&Math.abs(a.height-b.height)<1:b.top>=a.bottom&&Math.abs(a.width-b.width)<1}),'Both products must be visible in an equal responsive layout');assert.ok(await page.locator('#brand-hero .v5-product-image').evaluateAll(es=>es.length===2&&es.every(e=>{const r=e.getBoundingClientRect();return e.naturalWidth===2048&&e.naturalHeight===1152&&Math.abs(r.width/r.height-16/9)<.02&&getComputedStyle(e).objectFit==='contain'})),'Approved imagery must remain uncropped');assert.ok(await page.locator('#brand-hero .v5-hero-cta').evaluateAll(es=>es.every((e,i)=>{const s=getComputedStyle(e);return s.color==='rgb(255, 255, 255)'&&s.backgroundColor===(i?'rgb(165, 35, 50)':'rgb(255, 105, 0)')&&e.getBoundingClientRect().height>=44})), 'Hero CTA colors and touch targets');};
await barcodeCTA.click();assert.equal(new URL(page.url()).hash,'#production-workspace');await page.mouse.move(0,0);await page.evaluate(()=>window.scrollTo(0,0));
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
for(const [w,h] of [[1440,900],[1024,768],[430,932],[360,800]]){await page.setViewportSize({width:w,height:h});await page.mouse.move(0,0);await checkQuickLaunchCTA();await checkHero();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+w);await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'qa-screenshots/home-'+w+'.png',fullPage:true});if(w===1440||w===430)await page.screenshot({path:'qa-screenshots/home-first-screen-'+w+'.png'});}
await page.setViewportSize({width:1440,height:900});await page.locator('.home-theme-toggle').click();assert.equal(await page.locator('html').getAttribute('data-home-theme'),'dark');await page.mouse.move(0,0);await checkEditorialSurface();await checkQuickLaunchCTA();await checkHero();await page.screenshot({path:'qa-screenshots/home-dark.png',fullPage:true});
await page.locator('#sc-language-button').click();await page.locator('[data-lang=en]').click();assert.equal(await page.locator('html').getAttribute('lang'),'en');assert.ok((await page.locator('#production-workspace').textContent()).includes('Four tools in one suite, ready to start.'));await page.goto(base+'about.html');assert.equal(await page.locator('html').getAttribute('data-home-theme'),'dark');assert.equal(await page.locator('html').getAttribute('lang'),'en');await loadImages();await checkEditorialSurface();await page.screenshot({path:'qa-screenshots/about-dark.png',fullPage:true});
for(const [p,sel] of [['barcode.html','#label-container'],['barcode.html?mode=batch','#batchModeBtn'],['studio.html','#imageFile'],['carton.html','#sheet'],['sticker.html','#sheet']]){await page.goto(base+p,{waitUntil:'load'});assert.equal(await page.locator(sel).count(),1,p);await page.screenshot({path:'qa-screenshots/'+p.replace(/[^a-z0-9]/gi,'-')+'.png'});console.log('Browser entry OK: '+p)}
assert.deepEqual(errors,[]);console.log('V5 browser layout, theme, locale and all tool entry checks passed.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
