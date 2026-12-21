'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch();try{
fs.mkdirSync('qa-screenshots',{recursive:true});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));const base='http://127.0.0.1:8765/';
const checkEditorialSurface=async()=>{assert.equal(await page.locator('.v5-main>section.v5-wrap').evaluateAll(els=>els.filter(el=>getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)').length),0,'editorial sections must not inherit white card surfaces');};
const loadImages=async()=>{await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>{x.loading='eager';return x.decode().catch(()=>{})}))});assert.equal(await page.locator('img').evaluateAll(imgs=>imgs.filter(x=>!x.naturalWidth).length),0,'broken page images');};
const checkQuickLaunchCTA=async()=>{const buttons=page.locator('.v5-tool-actions .v5-btn');assert.equal(await buttons.count(),5);assert.ok(await buttons.evaluateAll(es=>es.every(e=>{const s=getComputedStyle(e);return s.backgroundColor==='rgb(255, 105, 0)'&&s.color==='rgb(255, 255, 255)'&&parseFloat(s.fontSize)>=(innerWidth<=790?14:16)&&parseInt(s.fontWeight)>=700&&e.getBoundingClientRect().height>=44})), 'All five Quick Launch CTAs must match in both themes');};
await page.goto(base,{waitUntil:'load'});await page.locator('#sc-language-button').waitFor();assert.equal(await page.locator('.v5-assist-copy strong').textContent(),'ให้เราช่วยเรื่องงานพิมพ์ไหม?');assert.equal(await page.locator('.v5-assist-copy p').textContent(),'สอบถามเรื่องสเปก ราคา หรือการสั่งงานกับทีม SCWork');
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
const checkRoam=async(w)=>{
  await page.setViewportSize({width:w,height:900});
  const roam=await page.locator('.v5-assist-character').evaluate(el=>{
    const a=el.getAnimations().find(x=>x.animationName==='v5-assist-roam');if(!a)return null;
    const copy=el.parentElement.querySelector('.v5-assist-copy'),cta=el.parentElement.querySelector('.v5-assist-cta');
    const c=copy.getBoundingClientRect().left,t=cta.getBoundingClientRect().left,edge=document.querySelector('.v5-brand-label').getBoundingClientRect().left;
    a.pause();a.currentTime=0;const start=el.getBoundingClientRect();a.currentTime=7000;const left=el.getBoundingClientRect();
    a.currentTime=14500;const end=el.getBoundingClientRect();
    const copySteady=Math.abs(c-copy.getBoundingClientRect().left)<1&&Math.abs(t-cta.getBoundingClientRect().left)<1;
    const samples=[];for(let time=0;time<=18000;time+=250){a.currentTime=time;samples.push(el.getBoundingClientRect().left)}
    a.currentTime=7000;
    return {start:start.left,left:left.left,end:end.left,edge,copySteady,neverCross:left.right<=start.right+1&&start.right<=c,rangeSafe:samples.every(x=>x>=left.left-1&&x<=start.left+1)};
  });
  assert.ok(roam&&roam.left>=0&&Math.abs(roam.left-(roam.edge-8))<=3&&roam.start-roam.left<=148.5&&Math.abs(roam.end-roam.start)<1&&roam.copySteady&&roam.neverCross&&roam.rangeSafe,'Mascot must align to the content-side boundary and return safely: '+w+' '+JSON.stringify(roam));
};
for(const w of [1920,1280,1100,1440])await checkRoam(w);
await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'qa-screenshots/chang-bird-left.png'});
await page.locator('.v5-assist-character').evaluate(el=>{const a=el.getAnimations().find(x=>x.animationName==='v5-assist-roam');a.play()});
const mascot=page.locator('.v5-assist-sprite[data-rendered=true] canvas');await mascot.waitFor();
assert.ok(await mascot.evaluate(async canvas=>{
  if(canvas.width!==229||canvas.height!==229)return false;
  const atlas=new Image();atlas.src=new URL('assets/v5/chang-bird-footer-atlas.webp',location.href).href;await atlas.decode();
  const sample=document.createElement('canvas');sample.width=sample.height=229;
  const s=sample.getContext('2d'),ctx=canvas.getContext('2d');
  const hash=c=>{const pixels=c.getImageData(0,0,229,229).data;let h=2166136261;for(let j=0;j<pixels.length;j+=4)h=Math.imul(h^(pixels[j]+pixels[j+1]*256+pixels[j+2]*65536+pixels[j+3]*16777216),16777619);return h};
  const originals=new Set(),observed=new Set();
  for(let i=0;i<30;i++){s.clearRect(0,0,229,229);s.drawImage(atlas,(i%6)*229,Math.floor(i/6)*229,229,229,0,0,229,229);originals.add(hash(s))}
  for(let i=0;i<45;i++){await new Promise(requestAnimationFrame);const h=hash(ctx);if(!originals.has(h))return false;observed.add(h)}
  return observed.size>=5;
}),'Mascot must show changing original poses with no blended double silhouette');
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
await page.locator('#sc-language-button').click();await page.locator('[data-lang=en]').click();assert.equal(await page.locator('html').getAttribute('lang'),'en');assert.ok((await page.locator('#production-workspace').textContent()).includes('Four tools in one suite, ready to start.'));assert.equal(await page.locator('.v5-assist-copy strong').textContent(),'Need help with your print job?');assert.equal(await page.locator('.v5-assist-copy p').textContent(),'Ask SCWork about specifications, pricing, or ordering.');assert.equal(await page.locator('.v5-assist-cta span').first().textContent(),'Get help');assert.deepEqual(await page.locator('#brand-hero .v5-product-description').allTextContents(),["Create barcodes, edit labels, design cartons and arrange sticker sheets for production-ready files.","Choose product models and colors, place your logo, preview the design and prepare artwork for screen printing and production."]);await page.goto(base+'about.html');assert.equal(await page.locator('html').getAttribute('data-home-theme'),'dark');assert.equal(await page.locator('html').getAttribute('lang'),'en');await loadImages();await checkEditorialSurface();await page.screenshot({path:'qa-screenshots/about-dark.png',fullPage:true});
for(const [p,sel] of [['barcode.html','#label-container'],['barcode.html?mode=batch','#batchModeBtn'],['studio.html','#imageFile'],['carton.html','#sheet'],['sticker.html','#sheet']]){await page.goto(base+p,{waitUntil:'load'});assert.equal(await page.locator(sel).count(),1,p);await page.screenshot({path:'qa-screenshots/'+p.replace(/[^a-z0-9]/gi,'-')+'.png'});console.log('Browser entry OK: '+p)}
const touch=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});await touch.goto(base,{waitUntil:'load'});await touch.emulateMedia({reducedMotion:'no-preference'});
assert.equal(await touch.locator('.v5-assist-character').evaluate(el=>getComputedStyle(el).animationName),'none');
const mobileMascot=touch.locator('.v5-assist-sprite[data-rendered=true] canvas');await mobileMascot.waitFor();const mobilePose=await mobileMascot.evaluate(c=>c.toDataURL());
await touch.waitForFunction(prev=>document.querySelector('.v5-assist-sprite canvas').toDataURL()!==prev,mobilePose,{timeout:2000});
await touch.emulateMedia({reducedMotion:'reduce'});
await touch.waitForTimeout(80);
const still=await mobileMascot.evaluate(c=>c.toDataURL());await touch.waitForTimeout(200);assert.equal(await mobileMascot.evaluate(c=>c.toDataURL()),still,'Reduced motion must freeze mascot at a stable pose');
const touchLink=touch.locator('#brand-hero .v5-product-image-link').first();assert.equal(await touchLink.locator('.v5-product-overlay').evaluate(el=>getComputedStyle(el).opacity),'0');await touchLink.tap();assert.equal(new URL(touch.url()).hash,'#production-workspace');await touch.close();
assert.deepEqual(errors,[]);console.log('V5 browser layout, theme, locale and all tool entry checks passed.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
