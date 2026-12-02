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
