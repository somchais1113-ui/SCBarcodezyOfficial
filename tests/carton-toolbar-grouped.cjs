'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('carton.html'),css=read('assets/carton.css'),js=read('assets/carton-text.js');
const toolbar=html.slice(html.indexOf('<div class="work-toolbar'),html.indexOf('<div class="layout">'));
for(const id of ["undo","redo","minus","zoom","plus","fit","gridToggle","pan","deleteObjects","copyObjects","pasteObjects","alignMenu","alignTo","advancedAlign","viewMenu","showSafe","showDims","safeMargin","textTool","editText","typeControls","fontFamily","fontStyle","fontSize","typeFormat","textAlign","letterSpacing","lineSpacing","brandPreset","toolbarDims","targetPanel"])assert.equal((toolbar.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
for(const key of ['view','objects','type','brand','placement']){assert.ok(toolbar.includes('category-'+key));assert.ok(toolbar.includes('id="tools-'+key+'"'));}
assert.equal((toolbar.match(/class="toolbar-row /g)||[]).length,2);
assert.ok(!js.includes('toolbarMore'));assert.ok(!js.includes('moreBody'));
assert.ok(css.includes('--grouped-toolbar-bottom'));assert.ok(css.includes('@media(max-width:520px)'));
new Function(js);
console.log('Grouped toolbar: retained controls, labels, responsive wiring and JS syntax passed');

// Readability regression: group titles, Thai captions, controls and contrast.
const grouped=css.slice(css.indexOf('/* Grouped Carton toolbar'));
assert.match(grouped,/\.tool-category-label strong\{font-size:14px/);
assert.match(grouped,/\.tool-category-label small\{font-size:12px/);
assert.match(grouped,/\.toolbar-size \.toolbar-dims\{[^}]*font-size:20px/);
assert.match(grouped,/\.tool-category button,\.grouped-toolbar \.toolbar-menu summary\{[^}]*font-size:13px/);
const luminance=h=>{const v=h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2];};
const colors=[...grouped.matchAll(/--group-ink:(#[0-9a-f]{6});--group-tint:(#[0-9a-f]{6});--group-line:(#[0-9a-f]{6})/g)];
assert.equal(colors.length,7);
for(const [,ink,tint] of colors)assert.ok((luminance(tint)+.05)/(luminance(ink)+.05)>=4.5,ink);
assert.ok(html.includes('carton.css?v=viewcontrols1'));
console.log('Toolbar readability and five group color contrast checks passed');

assert.ok(toolbar.includes('id="tools-align"'));assert.ok(toolbar.includes('id="tools-paragraph"'));
assert.equal((toolbar.match(/data-paragraph="/g)||[]).length,7);
assert.ok(!toolbar.includes('<details class="toolbar-menu" id="alignMenu"'));
assert.ok(css.includes('#tools #dims{gap:9px'));
const layout=new Function(js.replace('return {init,sync,outline,pointerDown};','return {paragraphLayout};')+'\nreturn CartonText.paragraphLayout;')();
const row={w:40,entries:[...'A B C'].map(char=>({char}))};
assert.equal(layout(row,100,'left',false).dx,0);
assert.equal(layout(row,100,'center',false).dx,30);
assert.equal(layout(row,100,'right',false).dx,60);
assert.equal(layout(row,100,'justify-left',false).extra,30);
assert.equal(layout(row,100,'justify-left',true).dx,0);
assert.equal(layout(row,100,'justify-center',true).dx,30);
assert.equal(layout(row,100,'justify-right',true).dx,60);
assert.equal(layout(row,100,'justify-all',true).extra,30);
assert.equal(layout({w:40,entries:[...' A  B '].map(char=>({char}))},100,'justify-all',true).gaps.size,1);
assert.equal(layout({w:40,entries:[...'ABC'].map(char=>({char}))},100,'justify-all',true).extra,0);
console.log('Inline alignment, paragraph modes and sidebar spacing passed');
