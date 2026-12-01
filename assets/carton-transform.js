/* Shared rotation geometry, mm coordinates with y down. */
const CartonTransform=(()=>{
 const norm=a=>((Number(a)||0)%360+360)%360;
 function extents(w,h,angle=0){const r=norm(angle)*Math.PI/180,c=Math.abs(Math.cos(r)),s=Math.abs(Math.sin(r)),W=w*c+h*s,H=w*s+h*c;return {w:W,h:H,dx:(w-W)/2,dy:(h-H)/2};}
 function bounds(o,ratio){const e=extents(o.w,o.w/ratio,o.angle);return {x:o.x+e.dx,y:o.y+e.dy,w:e.w,h:e.h};}
 function fit(o,ratio,b){const h=o.w/ratio,e=extents(o.w,h,o.angle),scale=Math.min(1,b.w/e.w,b.h/e.h),cx=o.x+o.w/2,cy=o.y+h/2;
  o.w*=scale;const nh=o.w/ratio,z=extents(o.w,nh,o.angle);o.x=Math.max(-z.dx,Math.min(b.w-z.w-z.dx,cx-o.w/2));o.y=Math.max(-z.dy,Math.min(b.h-z.h-z.dy,cy-nh/2));return o;}
 function matrix(x,y,w,h,angle=0){const r=norm(angle)*Math.PI/180,c=Math.cos(r),s=-Math.sin(r),cx=x+w/2,cy=y+h/2;return [w*c,w*s,-h*s,h*c,cx-w*c/2+h*s/2,cy-w*s/2-h*c/2];}
 return {norm,extents,bounds,fit,matrix};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CartonTransform;
