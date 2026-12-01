'use strict';
const assert=require('node:assert/strict');
const G=require('../assets/carton-transform.js');
const near=(x,y)=>Math.abs(x-y)<1e-7;
for(const angle of [0,15,45,90,135,180,270,359]){
 const w=100,h=40,x=20,y=30,e=G.extents(w,h,angle),m=G.matrix(x,y,w,h,angle),corners=[[0,0],[1,0],[0,1],[1,1]].map(([u,v])=>[m[0]*u+m[2]*v+m[4],m[1]*u+m[3]*v+m[5]]);
 assert.ok(near(Math.max(...corners.map(p=>p[0]))-Math.min(...corners.map(p=>p[0])),e.w));
 assert.ok(near(Math.max(...corners.map(p=>p[1]))-Math.min(...corners.map(p=>p[1])),e.h));
 assert.ok(near(m[4]+(m[0]+m[2])/2,x+w/2)&&near(m[5]+(m[1]+m[3])/2,y+h/2));
 const o={x:-15,y:80,w,angle};G.fit(o,w/h,{w:80,h:60});const q=G.bounds(o,w/h);assert.ok(q.x>=-1e-7&&q.y>=-1e-7&&q.x+q.w<=80.0000001&&q.y+q.h<=60.0000001);
}
assert.deepEqual(G.matrix(20,30,100,40,0),[100,-0,0,40,20,30]);
console.log('Rotation bounds, fit and PDF center tested at 8 angles.');
