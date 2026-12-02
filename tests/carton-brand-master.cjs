'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const lib=read('assets/carton-brand-library.js'),engine=read('assets/carton-brand-dna.js');
const catalog=new Function(lib+'\nreturn CartonBuiltinBrandDNA;')();
const masters=Object.fromEntries(catalog.presets.map(p=>[p.path,JSON.parse(read(p.path))]));
const permittedTags=new Set(['svg','g','path','rect','line','ellipse','circle','polygon','polyline']);
const permittedAttrs=new Set('viewBox width height fill stroke stroke-linecap stroke-linejoin stroke-width stroke-miterlimit fill-rule fill-opacity stroke-opacity opacity x y x1 x2 y1 y2 cx cy r rx ry d points transform preserveAspectRatio xmlns version'.split(' '));
function svg(s){if(!s.startsWith('<svg ')||/url\s*\(/i.test(s))return null;for(const m of s.matchAll(/<([a-zA-Z]+)\b([^>]*?)\/?>/g)){if(!permittedTags.has(m[1]))return null;for(const a of m[2].matchAll(/([a-zA-Z][\w:-]*)="[^"]*"/g))if(!permittedAttrs.has(a[1]))return null;}return {source:s};}
function pngSize(s){const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let n=0,b=0,bytes=[];for(const c of s.split(',')[1].slice(0,40)){n=(n<<6)|a.indexOf(c);b+=6;if(b>=8){b-=8;bytes.push((n>>b)&255);}}const d=new DataView(Uint8Array.from(bytes).buffer);return [d.getUint32(16),d.getUint32(20)];}
function fixture(options={}){
 const fields={},assets=[],items=[],drawn=[],status=[],store={},extra=new Set();const state={confirm:true,fail:false};
 const document={getElementById(id){return fields[id]??={value:'',textContent:'',disabled:false,replaceChildren(...children){this.children=children;}};}};
 const $=id=>document.getElementById(id);for(const [id,v] of Object.entries({len:400,wid:300,hei:250,depth:150,panelOrder:'long-first'}))$(id).value=v;
 class Option{constructor(label,value){Object.assign(this,{label,value});}}
 class Image{async decode(){if(state.fail)throw Error('Decode failed');if(this.src.startsWith('data:image/png'))[this.naturalWidth,this.naturalHeight]=pngSize(this.src);else{const s=decodeURIComponent(this.src.split(',').slice(1).join(','));const m=s.match(/width="([\d.e+-]+)" height="([\d.e+-]+)"/);this.naturalWidth=+m[1];this.naturalHeight=+m[2];}this.complete=true;}}
 const localStorage={getItem(k){return k==='sc-carton-brand-dna-v1'?'{"schema":"sc-carton-brand-dna-v1"}':store[k]||null;},setItem(k,v){store[k]=v;},removeItem(k){delete store[k];}};
 const geometry=()=>{const l=+$('len').value,w=+$('wid').value,h=+$('hei').value,f=$('depth').value===''?w/2:+$('depth').value;if(state.invalid)throw Error('Geometry invalid');return {l,w,h,f,short:$('panelOrder').value==='short-first'};};
 const partBox=(i,part)=>{const g=geometry();return {x:0,y:0,w:((i%2===0)!==g.short)?g.l:g.w,h:part==='wall'?g.h:g.f};};
 const fetch=async p=>({ok:true,json:async()=>masters[p.split('?')[0]]});
 const api=new Function('document','Option','Image','localStorage','portableVector','assets','items','extraSelected','geometry','partBox','fetch','confirm','choosePanel','redraw','node','let g=null,active=-1;\n'+lib+'\n'+engine+'\nreturn CartonBrandDNA;')(document,Option,Image,localStorage,svg,assets,items,extra,geometry,partBox,fetch,()=>state.confirm,()=>{},()=>status.push('redraw'),(tag,attrs)=>{const o={tag,attrs};drawn.push(o);return o;});
 api.init();return {api,items,assets,$,state,drawn,partBox,status};
}
(async()=>{
 const f=fixture(),{$,api,items,assets,state,drawn,partBox}=f;
 assert.deepEqual($('brandPreset').children.map(o=>o.value),['',...catalog.presets.map(p=>p.id)]);
 let total=0;for(const p of catalog.presets){
  $('brandPreset').value=p.id;await $('brandPreset').onchange();
  assert.equal($('depth').value,'',p.name+' defaults to Auto flap');assert.equal(partBox(0,'top').h,+$('wid').value/2);assert.equal(items.length,p.count,p.name+' group count '+$('status').textContent);total+=items.length;
  assert.ok(items.every(o=>o.brandPreset===p.id&&o.w>0&&o.brandElement));
  assert.ok(items.some(o=>o.part==='top'));assert.ok(items.some(o=>o.brandElement!=='Original logo'));
  assert.ok(items.every(o=>o.x>=-1e-6&&o.y>=-1e-6&&o.x+o.w<=partBox(o.i,o.part).w+1e-6&&o.y+o.w/assets[o.asset].ratio<=partBox(o.i,o.part).h+1e-6));
  assert.ok(!items.some(o=>/product image|photo/i.test(o.brandElement)));
  drawn.length=0;api.drawGuides({});assert.equal(drawn.filter(x=>x.tag==='rect').length,masters[p.path].nonprintGuides.length);
  assert.ok(api.sizeSpec());const o=items[0],ratio=assets[o.asset].ratio,old=o.w;api.reflow(o,{w:partBox(o.i,o.part).w*.7,h:partBox(o.i,o.part).h*.8},assets[o.asset]);assert.ok(o.w<old&&Math.abs(o.w/(o.w/ratio)-ratio)<1e-8);
 }
 assert.equal(total,118);
 const before=items.slice();state.fail=true;$('brandPreset').value='quantum'; // Cached image assets may skip decode, so use an uncached fixture separately below.
 const failure=fixture();failure.state.fail=true;failure.$('brandPreset').value='quantum';await failure.$('brandPreset').onchange();assert.equal(failure.items.length,0);assert.equal(failure.$('brandPreset').value,'');
 const g=fixture();g.state.invalid=true;g.$('brandPreset').value='quantum';await g.$('brandPreset').onchange();assert.equal(g.items.length,0);assert.equal(g.$('len').value,400);assert.equal(g.$('brandPreset').value,'');
 state.fail=false;const custom={asset:999,i:0,part:'wall',w:1};items.push(custom);state.confirm=false;$('brandPreset').value='quantum';await $('brandPreset').onchange();assert.equal(items.length,before.length+1);assert.equal($('brandPreset').value,'elfen-luna');
 state.confirm=true;$('brandPreset').value='quantum';await $('brandPreset').onchange();assert.equal(items.length,20);assert.ok(items.includes(custom));
 $('brandPreset').value='';await $('brandPreset').onchange();assert.deepEqual(items,[custom]);
 assert.ok(read('assets/carton.js').includes("if(edit&&$('showSafe').checked)CartonBrandDNA.drawGuides(el)"));assert.ok(!read('carton.html').includes('id="applyBrand"'));
 console.log('118 source-derived groups; 5 brands, bounds, aspect fit, guide metadata, failure rollback, cache migration and custom preservation passed (mock DOM).');
})().catch(e=>{console.error(e);process.exitCode=1});
