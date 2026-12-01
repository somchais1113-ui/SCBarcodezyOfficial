'use strict';
const assert=require('node:assert/strict');
const E=require('../assets/carton-halftone-engine.js');
const rgba=new Uint8ClampedArray(32*24*4);
for(let i=0;i<768;i++){const x=i%32,y=i>>5;rgba.set(x>5&&x<26&&y>4&&y<19?[x*5,100,150,255]:[255,255,255,255],i*4);}
const source=E.prepare(rgba,32,24);
const options={longMM:10,lpi:75,mode:'halftone',angle:45,detail:30,contrast:15};
const a=E.render(source,options,1200),c=E.render(source,{...options,lpi:135},1200),k=E.render(source,{...options,mode:'continuous'},1200);
assert.equal(E.settings({}).lpi,75);assert.equal(a.W,472);assert.equal(a.H,354);assert.equal(a.data[3],0);
assert.ok(a.data.some((x,i)=>i%4===3&&x===255));assert.ok(!a.data.some((x,i)=>i%4===3&&x!==0&&x!==255));
assert.ok(a.data.some((x,i)=>x!==c.data[i]));assert.ok(k.data.some((x,i)=>i%4===3&&x>0&&x<255));
assert.throws(()=>E.settings({lpi:45}));assert.throws(()=>E.render(source,{longMM:300},1200),/24 MP/);
console.log('Halftone defaults, binary screen, continuous tone, LPI change, sizing and limits passed.');
