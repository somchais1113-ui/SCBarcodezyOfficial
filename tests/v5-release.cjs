'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const home=read('index.html'),about=read('about.html'),css=read('assets/marketing-v5.css');
assert.equal((home.match(/class="v5-tool"/g)||[]).length,4);
assert.equal(new Set(home.match(/assets\/home-brands\/v43\/[a-z-]+\.webp/g)).size,11);
assert.equal((home.match(/data-motion="/g)||[]).length,4);
for(const link of ['barcode.html','barcode.html?mode=batch','studio.html','carton.html','sticker.html'])assert.ok(home.includes('href="'+link+'"'));
assert.ok(home.includes('Designed for Your Brand.')&&home.includes('Built for <em>Customization.'));
assert.ok(home.includes('href="https://somchais1113-ui.github.io/Sccustom/" target="_blank" rel="noopener noreferrer"'));
assert.ok(home.includes('id="hero-tab-barcode"')&&home.includes('id="hero-tab-custom"'));
assert.ok(home.includes('Designed for Designers.')&&home.includes('Built for <em>Production.'));
assert.ok(home.includes('assets/v5/hero-concept.webp'));
assert.equal((home.match(/role="tabpanel"/g)||[]).length,2);
assert.ok(home.includes('assets/v5/sccustom-hero-reference.webp'));
assert.ok(!home.includes('class="v5-btn v5-outline" href="#production-workspace">Barcodezy Tools'));
assert.ok(about.includes('v5-about-collage'));assert.ok(css.includes('max-width:1320px'));
for(const p of ['index.html','about.html','tools.html','features.html','enterprise.html','barcode.html','studio.html','carton.html','sticker.html']){
 const s=read(p);for(const m of s.matchAll(/(?:src|href)="([^"]+)"/g)){const u=m[1];if(/^(https?:|data:|mailto:|tel:|javascript:)/.test(u))continue;const [f,hash]=u.split('#');const local=f.split('?')[0];if(local)assert.ok(fs.existsSync(path.join(root,local)),p+' missing '+local);if(hash&&!local)assert.ok(s.includes('id="'+hash+'"'),p+' missing anchor '+hash)}
}
new Function(read('assets/marketing-v5.js'));new Function(read('assets/sc-locales.js'));
console.log('V5 landing, assets, navigation and source syntax passed.');
