'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');const h=read('index.html'),c=read('assets/home-credibility.css'),j=read('assets/home-credibility.js');
assert.ok(h.indexOf('id="brand-hero"')<h.indexOf('id="supported-title"'));assert.ok(h.indexOf('id="supported-title"')<h.indexOf('id="capabilities-title"'));assert.ok(h.indexOf('id="capabilities-title"')<h.indexOf('id="production-workspace"'));
assert.equal((h.match(/class="hero-slide premium-slide/g)||[]).length,5);assert.equal((h.match(/class="workspace-module module-/g)||[]).length,4);assert.equal((h.match(/class="capability-card"/g)||[]).length,3);
assert.equal((h.match(/class="brand-marquee-item"/g)||[]).length,10);assert.ok(h.includes('brand-marquee-group" aria-hidden="true"'));assert.ok(h.includes('ตัวอย่างแบรนด์และแม่แบบที่ระบบรองรับ'));
for(const id of ['quantum','elephant','elfen-glow','elfen-luna']){const m=JSON.parse(read('assets/carton-brands/'+id+'.json'));const a=m.assets[m.elements.find(e=>e.name==='Original logo').asset];assert.equal(read('assets/home-brands/'+id+'.svg'),a.data);}
assert.ok(c.includes('translateX(-50%)'));assert.ok(c.includes('prefers-reduced-motion:reduce'));assert.ok(c.includes('grid-template-columns:repeat(2,minmax(0,1fr))'));assert.ok(h.includes('href="barcode.html?mode=batch"'));new Function(j);
console.log('Homepage credibility: original hero/modules, supported brand assets, motion, feature cards and CTA layout checks passed');
