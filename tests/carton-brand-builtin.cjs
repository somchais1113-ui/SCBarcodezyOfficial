'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const lib=read('assets/carton-brand-library.js'),code=read('assets/carton-brand-dna.js');
const pack=new Function(lib+'\nreturn CartonBuiltinBrandDNA')();
const expected=['quantum','elephant','kioku','elfen-glow','elfen-luna'];
assert.deepEqual(pack.presets.map(p=>p.id),expected);
assert.ok(pack.presets.every(p=>!p.source&&!p.sha256&&!p.logo.sourceBoxPt));
assert.ok(!read('carton.html').includes('id="applyBrand"'));
function harness(stored){
 const fields={},assets=[],items=[],state={confirm:true,redraws:0};
 const document={getElementById(id){return fields[id]??={value:'',textContent:'',replaceChildren(...children){this.children=children;}};}};
 const $=id=>document.getElementById(id);
 const localStorage={getItem(){return stored;},setItem(){},removeItem(){stored=null;}};
 class Option{constructor(label,value){Object.assign(this,{label,value});}}
 class Image{async decode(){}}
 const portableVector=svg=>/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="[\d. ]+" width="[\d.]+" height="[\d.]+">(?:<path fill="(?:black|white)" fill-rule="nonzero" d="[MLCZm lcz\d.,\- ]+"\/>)+<\/svg>$/.test(svg)?{svg}:null;
 const geometry=()=>({l:+$('len').value,w:+$('wid').value,h:+$('hei').value,short:$('panelOrder').value==='short-first'});
 const partBox=(i)=>{const g=geometry();return {w:(i%2===0)!==g.short?g.l:g.w,h:g.h};};
 const registerAsset=a=>assets.push(a)-1;
 const api=new Function('document','localStorage','Option','Image','portableVector','items','assets','geometry','partBox','registerAsset','confirm','redraw','choosePanel','extraSelected','let g=null,active=-1;\n'+lib+'\n'+code+'\nreturn CartonBrandDNA;')(document,localStorage,Option,Image,portableVector,items,assets,geometry,partBox,registerAsset,()=>state.confirm,()=>state.redraws++,()=>{},new Set());
 api.init();return {api,$,items,assets,state};
}
(async()=>{
 const h=harness(null),{$,items,assets,state,api}=h;
 assert.deepEqual($('brandPreset').children.map(x=>x.value),['',...expected]);
 for(const p of pack.presets){
  $('brandPreset').value=p.id;await $('brandPreset').onchange();
  assert.equal(items.length,4);assert.ok(items.every(o=>o.brandPreset===p.id&&o.w>0));
  assert.equal(+$('len').value,Math.max(...p.dimensionsMM.slice(0,2)));assert.equal(+$('hei').value,p.dimensionsMM[2]);
  assert.equal(assets[items[0].asset].vector.svg,p.logo.svg);
 }
 const count=assets.length;$('brandPreset').value='quantum';await $('brandPreset').onchange();assert.equal(assets.length,count);
 items.push({asset:999,locked:false});state.confirm=false;$('brandPreset').value='kioku';await $('brandPreset').onchange();assert.equal($('brandPreset').value,'quantum');assert.equal(items.length,5);
 state.confirm=true;$('brandPreset').value='';await $('brandPreset').onchange();assert.equal(items.length,1);assert.equal(items[0].asset,999);
 const bad=harness('invalid json');assert.equal(bad.$('brandPreset').children.length,6);
 console.log('Built-in five brands; original SVG unchanged; automatic selection, switch, cancel, Custom and invalid cache fallback passed (mock DOM).');
})().catch(e=>{console.error(e);process.exitCode=1});
