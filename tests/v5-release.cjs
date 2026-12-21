'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const home=read('index.html'),about=read('about.html'),css=read('assets/marketing-v5.css');
assert.equal((home.match(/class="v5-tool"/g)||[]).length,4);
assert.equal(new Set(home.match(/assets\/home-brands\/v43\/[a-z-]+\.webp/g)).size,11);
assert.equal((home.match(/data-motion="/g)||[]).length,4);
for(const link of ['barcode.html','barcode.html?mode=batch','studio.html','carton.html','sticker.html'])assert.ok(home.includes('href="'+link+'"'));
assert.ok(home.includes('href="https://somchais1113-ui.github.io/Sccustom/" target="_blank" rel="noopener noreferrer"'));
assert.ok(home.includes('href="#production-workspace">Start Creating'));
assert.ok(home.includes('Start Customizing'));
assert.equal((home.match(/class="v5-product-card"/g)||[]).length,2);
assert.equal((home.match(/class="v5-product-image-link /g)||[]).length,2);
assert.equal((home.match(/class="v5-product-description"/g)||[]).length,2);
assert.ok(css.includes('rgba(12,23,39,.46)')&&css.includes('(hover:hover) and (pointer:fine)'));
assert.ok(home.includes('assets/v5/hero-barcodezy-approved.webp')&&home.includes('assets/v5/hero-sccustom-approved.webp'));
assert.ok(!home.includes('role="tabpanel"')&&!home.includes('class="v5-hero-auto"'));
assert.ok(about.includes('v5-about-collage'));assert.ok(css.includes('max-width:1320px'));
for(const p of ['index.html','about.html','tools.html','features.html','enterprise.html','barcode.html','studio.html','carton.html','sticker.html']){
 const s=read(p);for(const m of s.matchAll(/(?:src|href)="([^"]+)"/g)){const u=m[1];if(/^(https?:|data:|mailto:|tel:|javascript:)/.test(u))continue;const [f,hash]=u.split('#');const local=f.split('?')[0];if(local)assert.ok(fs.existsSync(path.join(root,local)),p+' missing '+local);if(hash&&!local)assert.ok(s.includes('id="'+hash+'"'),p+' missing anchor '+hash)}
}
assert.equal((home.match(/data-promo-slide(?=\s)/g)||[]).length,4);
for(const name of ['promo-barcode.webp','promo-carton.webp','promo-custom.webp','promo-workflow.webp','chang-bird-footer-atlas.webp'])assert.ok(fs.existsSync(path.join(root,'assets/v5',name)));
assert.ok(home.includes('class="v5-assist-bar"')&&home.includes('class="v5-assist-sprite"'));
assert.ok(read('assets/home-promo-v6.css').includes('background-size:600% 500%'));
assert.ok(css.includes('v5-product-slow-zoom 12s')&&css.includes('scale(1.04)')&&css.includes('.landing-shell:has(#brand-hero)'));
assert.ok(read('assets/home-promo-v6.css').includes('v5-assist-roam 18s'));
assert.ok(read('assets/home-promo-v6.css').includes('min(148px,calc((100vw - 1040px)/2 - 16px))'));
assert.ok(read('assets/home-promo-v6.js').includes("frameTime=90")&&!read('assets/home-promo-v6.js').includes("globalCompositeOperation='lighter'"));
assert.ok(home.includes('ให้เราช่วยเรื่องงานพิมพ์ไหม?')&&home.includes('สอบถามเรื่องสเปก ราคา หรือการสั่งงานกับทีม SCWork')&&home.includes('https://scprintinkjet.vercel.app/#contact'));
assert.ok(read('assets/home-promo-v6.css').includes('font-family:"Noto Sans Thai","Be Vietnam Pro"'));
new Function(read('assets/home-promo-v6.js'));
new Function(read('assets/marketing-v5.js'));new Function(read('assets/sc-locales.js'));
console.log('V5 landing, assets, navigation and source syntax passed.');
