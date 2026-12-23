'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch();try{
fs.mkdirSync('qa-screenshots',{recursive:true});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));const base='http://127.0.0.1:8765/';
const checkEditorialSurface=async()=>{assert.equal(await page.locator('.v5-main>section.v5-wrap').evaluateAll(els=>els.filter(el=>getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)').length),0,'editorial sections must not inherit white card surfaces');};
const loadImages=async()=>{await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>{x.loading='eager';return x.decode().catch(()=>{})}))});assert.equal(await page.locator('img').evaluateAll(imgs=>imgs.filter(x=>!x.naturalWidth).length),0,'broken page images');};
const checkQuickLaunchCTA=async()=>{const buttons=page.locator('.v5-tool-actions .v5-btn');assert.equal(await buttons.count(),5);assert.ok(await buttons.evaluateAll(es=>es.every(e=>{const s=getComputedStyle(e);return s.backgroundColor==='rgb(255, 105, 0)'&&s.color==='rgb(255, 255, 255)'&&parseFloat(s.fontSize)>=(innerWidth<=790?14:16)&&parseInt(s.fontWeight)>=700&&e.getBoundingClientRect().height>=44})), 'All five Quick Launch CTAs must match in both themes');};
await page.goto(base,{waitUntil:'load'});await page.locator('#sc-language-button').waitFor();assert.equal(await page.locator('.v5-assist-copy strong').textContent(),'ให้เราช่วยเรื่องงานพิมพ์ไหม?');assert.equal(await page.locator('.v5-assist-copy p').textContent(),'สอบถามเรื่องสเปก ราคา หรือการสั่งงานกับทีม');
assert.equal(await page.locator('.v5-tool').count(),4);
const customCTA=page.locator('#brand-hero .v5-custom-cta'),barcodeCTA=page.locator('#brand-hero .v5-barcode-cta');
assert.equal(await customCTA.getAttribute('href'),'https://somchais1113-ui.github.io/Sccustom/');
assert.equal(await customCTA.getAttribute('target'),'_blank');
assert.equal(await customCTA.getAttribute('rel'),'noopener noreferrer');
assert.equal(await barcodeCTA.getAttribute('href'),'#production-workspace');
assert.equal(await page.locator('#brand-hero [role="tab"],#brand-hero .v5-hero-auto').count(),0);
const checkHero=async()=>{const cards=page.locator('#brand-hero .v5-product-card');assert.equal(await cards.count(),2);assert.ok(await barcodeCTA.isVisible());assert.ok(await customCTA.isVisible());assert.ok(await cards.evaluateAll(es=>{const [a,b]=es.map(e=>e.getBoundingClientRect());return innerWidth>790?Math.abs(a.top-b.top)<1&&Math.abs(a.width-b.width)<1&&Math.abs(a.height-b.height)<1:b.top>=a.bottom&&Math.abs(a.width-b.width)<1}),'Both products must be visible in an equal responsive layout');assert.ok(await page.locator('#brand-hero .v5-product-image').evaluateAll(es=>es.length===2&&es.every(e=>{const r=e.getBoundingClientRect();return e.naturalWidth===2048&&e.naturalHeight===1152&&Math.abs(r.width/r.height-16/9)<.02&&getComputedStyle(e).objectFit==='contain'})),'Approved imagery must remain uncropped');assert.ok(await page.locator('#brand-hero .v5-hero-cta').evaluateAll(es=>es.every((e,i)=>{const s=getComputedStyle(e);return s.color==='rgb(255, 255, 255)'&&s.backgroundColor===(i?'rgb(165, 35, 50)':'rgb(255, 105, 0)')&&e.getBoundingClientRect().height>=44})), 'Hero CTA colors and touch targets');};
const imageLinks=page.locator('#brand-hero .v5-product-image-link');
assert.equal(await imageLinks.count(),2);assert.equal(await imageLinks.nth(0).getAttribute('href'),'#production-workspace');assert.equal(await imageLinks.nth(1).getAttribute('href'),'https://somchais1113-ui.github.io/Sccustom/');assert.equal(await imageLinks.nth(1).getAttribute('target'),'_blank');assert.equal(await imageLinks.nth(1).getAttribute('rel'),'noopener noreferrer');
const overlays=page.locator('#brand-hero .v5-product-overlay');
await page.mouse.move(0,0);assert.ok(await overlays.evaluateAll(es=>es.every(e=>getComputedStyle(e).opacity==='0')));
for(let i=0;i<2;i++){await imageLinks.nth(i).hover();assert.equal(await overlays.nth(i).evaluate(el=>getComputedStyle(el).opacity),'1');assert.equal(await overlays.nth(1-i).evaluate(el=>getComputedStyle(el).opacity),'0');assert.equal(await overlays.nth(i).locator('.v5-product-overlay-cta').evaluate(el=>getComputedStyle(el).backgroundColor),i?'rgb(165, 35, 50)':'rgb(255, 105, 0)');await page.screenshot({path:'qa-screenshots/product-hover-'+i+'.png'});}
await page.mouse.move(0,0);assert.ok(await overlays.evaluateAll(es=>es.every(e=>getComputedStyle(e).opacity==='0')));
await page.keyboard.press('Tab');await imageLinks.nth(0).focus();assert.equal(await imageLinks.nth(0).evaluate(el=>el.matches(':focus-visible')),true);assert.equal(await overlays.nth(0).evaluate(el=>getComputedStyle(el).opacity),'1');await page.keyboard.press('Enter');assert.equal(new URL(page.url()).hash,'#production-workspace');await page.evaluate(()=>{document.activeElement.blur();window.scrollTo(0,0)});
const checkProductMeta=async()=>{assert.ok(await page.locator('#brand-hero .v5-product-meta').evaluateAll(es=>es.length===2&&es.every(e=>{const a=e.querySelector('.v5-product-name').getBoundingClientRect(),b=e.querySelector('.v5-product-description').getBoundingClientRect(),d=e.getBoundingClientRect();return b.width>0&&b.height>0&&b.right<=d.right+1&&(innerWidth>790?b.left>=a.right&&Math.abs(a.top-b.top)<1:b.top>=a.bottom)})),'Descriptions must be alongside headings on desktop and stacked on mobile');};
const promo=page.locator('#production-banner'),slide=page.locator('[data-promo-slide]'),dots=page.locator('[data-promo-dot]'),visibleSlide=page.locator('[data-promo-slide]:not([hidden])'),play=page.locator('[data-promo-play]');
assert.equal(await slide.count(),4);
assert.equal(await visibleSlide.count(),1);
assert.equal(await play.getAttribute('aria-label'),'Play banner rotation');
assert.equal(await page.locator('.v5-assist-sprite').evaluate(el=>getComputedStyle(el).animationName),'none');
assert.equal(await page.locator('.v5-assist-character').evaluate(el=>getComputedStyle(el).animationName),'none');
assert.ok(await page.locator('#brand-hero .v5-product-image').evaluateAll(es=>es.every(el=>getComputedStyle(el).animationName==='none')));
const checkBackground=async(dark=false)=>{const bg=await page.locator('.landing-shell').evaluate(el=>getComputedStyle(el).backgroundImage);assert.ok(bg.includes('radial-gradient')&&bg.includes(dark?'40, 70, 106':'249, 219, 197'),'Homepage studio gradient must adapt to theme');};
await checkBackground();
const checkPromo=async()=>{assert.equal(await visibleSlide.count(),1);assert.ok(await promo.evaluate(el=>{const b=el.querySelector('.v5-promo-stage').getBoundingClientRect(),copy=el.querySelector('[data-promo-slide]:not([hidden]) .v5-promo-cta').getBoundingClientRect(),controls=el.querySelector('.v5-promo-controls').getBoundingClientRect();return b.width<=innerWidth&&copy.bottom<=controls.top+1&&controls.right<=b.right&&b.height<=250}),'Banner content must fit its responsive stage');const bar=page.locator('.v5-assist-bar');assert.ok(await bar.evaluate(el=>{const r=el.getBoundingClientRect(),a=el.querySelector('a').getBoundingClientRect();return getComputedStyle(el).position==='fixed'&&Math.abs(r.bottom-innerHeight)<1&&r.height<=110&&a.height>=44&&a.right<=innerWidth}),'Footer stays within viewport and has an accessible CTA');assert.equal(await page.locator('.v5-assist-cta').getAttribute('href'),'https://scprintinkjet.vercel.app/#contact');assert.equal(await page.locator('.v5-assist-cta').getAttribute('target'),'_blank');assert.equal(await page.locator('.v5-assist-cta').getAttribute('rel'),'noopener noreferrer');assert.ok(await bar.evaluate(el=>{const c=el.querySelector('.v5-assist-copy'),title=c.querySelector('strong'),sub=c.querySelector('p'),a=el.querySelector('a'),sprite=el.querySelector('.v5-assist-sprite'),r=c.getBoundingClientRect(),b=el.getBoundingClientRect();return getComputedStyle(title).fontFamily.includes('Noto Sans Thai')&&getComputedStyle(title).fontWeight==='800'&&parseFloat(getComputedStyle(title).fontSize)>=13&&getComputedStyle(sub).fontWeight==='400'&&r.top>=b.top-1&&r.bottom<=b.bottom+1&&r.right<=a.getBoundingClientRect().left+1&&(innerWidth<=790||sprite.offsetWidth===136)}),'Help dock type and layout must match the reference without clipping');};
for(let i=0;i<4;i++){await dots.nth(i).click();assert.equal(await page.locator('[data-promo-count]').textContent(),String(i+1).padStart(2,'0'));assert.equal(await visibleSlide.locator('a').getAttribute('href'),['barcode.html','carton.html','https://somchais1113-ui.github.io/Sccustom/','#production-workspace'][i]);assert.ok(await visibleSlide.locator('img').evaluate(e=>e.naturalWidth===2048&&e.naturalHeight===1152));await checkPromo();await page.screenshot({path:'qa-screenshots/banner-'+(i+1)+'.png'});}
await page.locator('[data-promo-next]').click();assert.equal(await page.locator('[data-promo-count]').textContent(),'01');await page.locator('[data-promo-prev]').click();assert.equal(await page.locator('[data-promo-count]').textContent(),'04');await dots.nth(0).click();
await page.emulateMedia({reducedMotion:'no-preference'});
assert.ok(await page.locator('#brand-hero .v5-product-image').evaluateAll(es=>es.every(el=>{
  const a=el.getAnimations().find(x=>x.animationName==='v5-product-slow-zoom');if(!a)return false;
  const parent=el.parentElement.getBoundingClientRect(),delay=a.effect.getTiming().delay;
  const prior=a.currentTime;a.pause();a.currentTime=12000+delay;const start=el.getBoundingClientRect();
  a.currentTime=18000+delay;const peak=el.getBoundingClientRect();
  a.currentTime=24000+delay;const end=el.getBoundingClientRect(),r=el.parentElement.getBoundingClientRect();
  a.currentTime=prior;a.play();
  return Math.abs(start.width/end.width-1)<.005&&Math.abs(peak.width/start.width-1.04)<.006&&Math.abs(r.width-parent.width)<1&&getComputedStyle(el.parentElement).overflow==='hidden';
})), 'Both product images must zoom 100→104→100 percent within unchanged clipped frames');
await page.locator('#brand-hero .v5-product-image-link').first().hover();
assert.equal(await page.locator('#brand-hero .v5-product-image').first().evaluate(el=>getComputedStyle(el).animationPlayState),'paused');
await page.mouse.move(0,0);
const readStatic=async(tab)=>tab.locator('.v5-assist-character').evaluate(el=>{
  const sprite=el.querySelector('.v5-assist-sprite'),copy=el.parentElement.querySelector('.v5-assist-copy'),cta=el.parentElement.querySelector('.v5-assist-cta'),style=getComputedStyle(sprite),r=el.getBoundingClientRect(),s=sprite.getBoundingClientRect(),c=copy.getBoundingClientRect(),t=cta.getBoundingClientRect();
  return {left:r.left,top:s.top,copyLeft:c.left,ctaRight:t.right,edge:document.querySelector('.v5-brand-label').getBoundingClientRect().left,pose:style.backgroundPosition,source:style.backgroundImage,anim:el.getAnimations().length+sprite.getAnimations().length,transform:style.transform,overlap:s.right>c.left+.5,canvases:el.querySelectorAll('canvas').length};
});
const checkStaticPose=async(tab)=>{const a=await readStatic(tab);assert.equal(a.pose,'80% 75%');assert.ok(a.source.includes('chang-bird-footer-atlas.webp'));assert.equal(a.anim,0);assert.equal(a.transform,'none');assert.equal(a.canvases,0);assert.ok(!a.overlap&&a.left>=0,'One fixed pose must remain to the left of the copy');return a};
for(const w of [1920,1280,1100,1440]){
  await page.setViewportSize({width:w,height:900});await page.mouse.move(0,0);
  const a=await checkStaticPose(page);
  assert.ok(Math.abs(a.left-(a.edge-8))<=3&&Math.abs(a.copyLeft-(a.left+148))<=2&&Math.abs(a.ctaRight-(w+1040)/2)<=3,'Static dock must match the reference alignment at '+w+' '+JSON.stringify(a));
  await page.locator('.v5-assist-bar').hover();await page.waitForTimeout(170);
  assert.deepEqual(await checkStaticPose(page),a,'Hover must not move or change the portrait');
}
await page.mouse.move(0,0);await page.evaluate(()=>window.scrollTo(0,0));
const a=await checkStaticPose(page);await page.waitForTimeout(350);assert.deepEqual(await checkStaticPose(page),a,'Mascot must remain entirely still in normal motion mode');
await page.locator('.v5-assist-sprite').evaluate(async el=>{const img=new Image(),style=getComputedStyle(el);img.src=style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)[1];await img.decode();if(img.naturalWidth!==1374||img.naturalHeight!==1145)throw Error('Unexpected atlas size')});
await page.screenshot({path:'qa-screenshots/chang-bird-static.png'});
await play.click();await page.mouse.move(0,0);await page.evaluate(()=>document.activeElement.blur());await page.waitForFunction(()=>document.querySelector('[data-promo-count]').textContent==='02',null,{timeout:9000});await play.click();assert.equal(await play.getAttribute('aria-label'),'Play banner rotation');await dots.nth(0).click();await page.emulateMedia({reducedMotion:'reduce'});await page.mouse.move(0,0);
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
for(const [w,h] of [[1440,900],[1024,768],[430,932],[360,800]]){await page.setViewportSize({width:w,height:h});await page.mouse.move(0,0);await checkQuickLaunchCTA();await checkHero();await checkProductMeta();await checkPromo();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+w);await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'qa-screenshots/home-'+w+'.png',fullPage:true});if(w===1440||w===430)await page.screenshot({path:'qa-screenshots/home-first-screen-'+w+'.png'});}
await page.setViewportSize({width:1440,height:900});await page.locator('.home-theme-toggle').click();assert.equal(await page.locator('html').getAttribute('data-home-theme'),'dark');await page.mouse.move(0,0);await checkEditorialSurface();await checkBackground(true);await checkQuickLaunchCTA();await checkHero();await checkProductMeta();await checkPromo();await page.screenshot({path:'qa-screenshots/home-dark.png',fullPage:true});
await page.locator('#sc-language-button').click();await page.locator('[data-lang=en]').click();assert.equal(await page.locator('html').getAttribute('lang'),'en');assert.ok((await page.locator('#production-workspace').textContent()).includes('Four tools in one suite, ready to start.'));assert.equal(await page.locator('.v5-assist-copy strong').textContent(),'Need help with your print job?');assert.equal(await page.locator('.v5-assist-copy p').textContent(),'Ask our team about specifications, pricing, or ordering.');assert.equal(await page.locator('.v5-assist-cta span').first().textContent(),'Get help');assert.deepEqual(await page.locator('#brand-hero .v5-product-description').allTextContents(),["Create barcodes, edit labels, design cartons and arrange sticker sheets for production-ready files.","Choose product models and colors, place your logo, preview the design and prepare artwork for screen printing and production."]);await page.goto(base+'about.html');assert.equal(await page.locator('html').getAttribute('data-home-theme'),'dark');assert.equal(await page.locator('html').getAttribute('lang'),'en');await loadImages();await checkEditorialSurface();await page.screenshot({path:'qa-screenshots/about-dark.png',fullPage:true});
for(const [p,sel] of [['barcode.html','#label-container'],['barcode.html?mode=batch','#batchModeBtn'],['studio.html','#imageFile'],['carton.html','#sheet'],['sticker.html','#sheet']]){await page.goto(base+p,{waitUntil:'load'});assert.equal(await page.locator(sel).count(),1,p);await page.screenshot({path:'qa-screenshots/'+p.replace(/[^a-z0-9]/gi,'-')+'.png'});console.log('Browser entry OK: '+p)}
const touch=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});await touch.goto(base,{waitUntil:'load'});await touch.emulateMedia({reducedMotion:'no-preference'});
const mobileStill=await checkStaticPose(touch);await touch.waitForTimeout(350);assert.deepEqual(await checkStaticPose(touch),mobileStill);
await touch.emulateMedia({reducedMotion:'reduce'});assert.deepEqual(await checkStaticPose(touch),mobileStill);
const touchLink=touch.locator('#brand-hero .v5-product-image-link').first();assert.equal(await touchLink.locator('.v5-product-overlay').evaluate(el=>getComputedStyle(el).opacity),'0');await touchLink.tap();assert.equal(new URL(touch.url()).hash,'#production-workspace');await touch.close();

/* Smart Database 2.0 browser QA: mock Google only, never transmit real product data. */
const snapshots=[];
async function mockGooglePage(){
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await context.addInitScript(()=>{window.google={accounts:{oauth2:{initTokenClient:cfg=>({requestAccessToken:()=>cfg.callback({access_token:'qa-token',expires_in:3600})}),hasGrantedAllScopes:()=>true,revoke:()=>{}}}};});
 await context.route('https://sheets.googleapis.com/**',route=>route.fulfill({status:403,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization'},json:{error:'mock Sheet unavailable'}}));
 await context.route('https://jgyzpnkeqwfgbodkzqxq.supabase.co/**',route=>route.fulfill({status:503,json:{error:'QA offline'},headers:{'access-control-allow-origin':'*','access-control-allow-headers':'apikey,authorization,content-type'}}));
 await context.route('https://www.googleapis.com/**',async route=>{
  const req=route.request(),url=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(url.pathname.includes('/upload/')){const raw=req.postData(),match=raw.match(/Content-Type: application\/json\r\n\r\n([\s\S]+?)\r\n--SCB_/);assert.ok(match,'valid multipart snapshot');const data=JSON.parse(match[1]),item={id:String(snapshots.length+1),createdTime:'2026-12-24T00:00:00Z',size:match[1].length,data};snapshots.push(item);return route.fulfill({json:{id:item.id,createdTime:item.createdTime},headers});}
  if(url.searchParams.get('alt')==='media')return route.fulfill({json:snapshots.at(-1).data,headers});
  return route.fulfill({json:{files:snapshots.length?[{id:snapshots.at(-1).id,createdTime:snapshots.at(-1).createdTime,size:snapshots.at(-1).size}]:[]},headers});
 });
 const p=await context.newPage();await p.goto(base+'barcode.html',{waitUntil:'load'});await p.waitForFunction(()=>document.querySelector('#pdEnabled')&&!document.querySelector('#pdEnabled').disabled);
 return {context,p};
}
const qa1=await mockGooglePage(),p1=qa1.p;
assert.equal(await p1.locator('#pdManager').isVisible(),false);
await p1.locator('#pdModeBtn').click();assert.equal(await p1.locator('#pdManager').isVisible(),true);
const boxes=await Promise.all(['#singleModeBtn','#batchModeBtn','#pdModeBtn'].map(sel=>p1.locator(sel).boundingBox()));assert.equal(new Set(boxes.map(b=>Math.round(b.y))).size,1,'three menu cards in same row');
await p1.screenshot({path:'qa-screenshots/smart-database-mobile.png'});
await p1.locator('#batchModeBtn').click();assert.equal(await p1.locator('#pdManager').isVisible(),false);
await p1.locator('#pdModeBtn').click();
await p1.locator('#pdSourceURL').fill('https://docs.google.com/spreadsheets/d/QA_TEST/edit?gid=7');await p1.locator('#pdSourceName').fill('QA only');await p1.locator('#pdRegister').click();await p1.waitForFunction(()=>document.querySelector('#pdCount').textContent.includes('1 แหล่ง'));
await p1.reload();await p1.waitForFunction(()=>document.querySelector('#pdCount')?.textContent.includes('1 แหล่ง'));
async function connectQA(p){await p.locator('#pdModeBtn').click();await p.getByText('Google Sync & Private Cloud',{exact:true}).click();await p.locator('#pdOAuthClient').fill('qa.apps.googleusercontent.com');await p.locator('#pdCloudEnabled').check();await p.locator('#pdGoogleConnect').click();}
await connectQA(p1);await p1.waitForFunction(()=>document.querySelector('#pdCloudStatus').textContent.includes('สำรอง Private Cloud แล้ว'),{},{timeout:15000});
assert.equal(snapshots.length,1);assert.ok(snapshots[0].data.sources[0].url.endsWith('gid=7'));
const qa2=await mockGooglePage(),p2=qa2.p;await connectQA(p2);await p2.waitForFunction(()=>document.querySelector('#pdCount').textContent.includes('1 แหล่ง'),{},{timeout:15000});
assert.equal(await p2.locator('#pdSources').getByText('QA only',{exact:true}).isVisible(),true);
await qa1.context.close();await qa2.context.close();
console.log('Smart Database 2.0: three-card mobile layout, reload persistence, private snapshot and fresh-browser restore passed (mock Google API).');

const sharedContext=await browser.newContext({viewport:{width:390,height:844}});
await sharedContext.addInitScript(()=>{const req=indexedDB.open('SCBarcodezyProductData_v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('sources',{keyPath:'id'});req.onsuccess=()=>{window.qaOldDatabase=req.result;};});
const centralUrl='https://jgyzpnkeqwfgbodkzqxq.supabase.co/**';
const sharedRecord={item:'000123',ean:'9900012001235',brand:'DEMO',title:'QA TITLE',thai:'QA TH',english:'QA EN',country:'CHN',gtin3:'39900012001236',qty3:'120',gtin4:'49900012001233',qty4:'1200'};
await sharedContext.route(centralUrl,route=>route.fulfill({json:[{revision:1,updated_at:'2026-12-23T00:00:00Z',sources:[{id:'shared:synthetic',name:'QA',records:[sharedRecord]}]}],headers:{'access-control-allow-origin':'*','access-control-allow-headers':'apikey'}}));
const sp=await sharedContext.newPage();await sp.goto(base+'barcode.html',{waitUntil:'load'});await sp.waitForFunction(()=>document.querySelector('#pdCount')?.textContent.includes('ฐานข้อมูลกลาง'));assert.equal(await sp.locator('#pdEnabled').isChecked(),true);
await sp.locator('#gtinLevel').selectOption('3');await sp.locator('#gtin13').fill('000123');await sp.waitForFunction(()=>document.querySelector('#pdSingleResult')?.textContent.includes('9900012001235'));
await sp.locator('#pdModeBtn').click();assert.equal(await sp.locator('#pdLocalTools').isVisible(),false);assert.equal(await sp.locator('#pdCentralPublish').isDisabled(),true);
await sharedContext.unroute(centralUrl);await sharedContext.route(centralUrl,route=>route.abort());await sp.reload();await sp.waitForFunction(()=>document.querySelector('#pdCount')?.textContent.includes('ฐานข้อมูลกลาง'));await sp.locator('#pdModeBtn').click();await sp.locator('#pdCentralMode').click();assert.equal(await sp.locator('#pdLocalTools').isVisible(),true);await sharedContext.close();
console.log('Shared guest lookup, read-only controls and offline cache passed.');
const blockedContext=await browser.newContext();await blockedContext.addInitScript(()=>{const req=indexedDB.open('SCBarcodezyProductData_v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('sources',{keyPath:'id'});req.onsuccess=()=>{window.qaHeldDb=req.result;indexedDB.open('SCBarcodezyProductData_v1',2);};});
await blockedContext.route(centralUrl,route=>route.fulfill({json:[{revision:1,updated_at:'2026-12-23T00:00:00Z',sources:[{id:'shared:synthetic',name:'QA',records:[sharedRecord]}]}],headers:{'access-control-allow-origin':'*','access-control-allow-headers':'apikey'}}));
const blockedPage=await blockedContext.newPage();await blockedPage.goto(base+'barcode.html',{waitUntil:'load'});await blockedPage.waitForFunction(()=>document.querySelector('#pdCount')?.textContent.includes('ฐานข้อมูลกลาง'));assert.equal(await blockedPage.locator('#pdEnabled').isChecked(),true);await blockedContext.close();console.log('Guest remains available independently of local storage initialization.');

assert.deepEqual(errors,[]);console.log('V5 browser layout, theme, locale and all tool entry checks passed.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

