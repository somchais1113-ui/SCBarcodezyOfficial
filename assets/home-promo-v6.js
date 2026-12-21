/* Homepage feature slider. One visible slide; navigation remains usable without autoplay. */
(()=>{'use strict';
const root=document.getElementById('production-banner');if(!root)return;
const slides=[...root.querySelectorAll('[data-promo-slide]')],dots=[...root.querySelectorAll('[data-promo-dot]')],control=root.querySelector('.v5-promo-controls'),count=root.querySelector('[data-promo-count]'),play=root.querySelector('[data-promo-play]');
if(slides.length!==4||dots.length!==slides.length||!play)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let index=0,playing=!reduced.matches,hover=false,focus=false,visible=true,timer=0,manual=false;
function cancel(){clearTimeout(timer);timer=0}
function schedule(){cancel();if(playing&&!hover&&!focus&&visible&&!document.hidden)timer=setTimeout(()=>{show(index+1);schedule()},6500)}
function updatePlay(){const label=playing?'Pause banner rotation':'Play banner rotation';play.setAttribute('aria-label',label);play.title=label;play.querySelector('span').textContent=playing?'Ⅱ':'▶'}
function show(next){index=(next+slides.length)%slides.length;slides.forEach((s,i)=>{s.hidden=i!==index;s.classList.toggle('is-entering',i===index)});dots.forEach((d,i)=>{if(i===index)d.setAttribute('aria-current','true');else d.removeAttribute('aria-current')});count.textContent=String(index+1).padStart(2,'0')}
function select(i){manual=true;playing=false;show(i);updatePlay();schedule()}
root.querySelector('[data-promo-prev]').addEventListener('click',()=>select(index-1));
root.querySelector('[data-promo-next]').addEventListener('click',()=>select(index+1));
dots.forEach((d,i)=>d.addEventListener('click',()=>select(i)));
play.addEventListener('click',()=>{manual=true;playing=!playing;updatePlay();schedule()});
root.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;schedule()}});
root.addEventListener('pointerleave',()=>{hover=false;schedule()});
root.addEventListener('focusin',()=>{focus=true;schedule()});
root.addEventListener('focusout',e=>{if(!root.contains(e.relatedTarget)){focus=false;schedule()}});
document.addEventListener('visibilitychange',schedule);
if(reduced.addEventListener)reduced.addEventListener('change',e=>{if(!manual||e.matches){playing=!e.matches;updatePlay();schedule()}});
if('IntersectionObserver'in window)new IntersectionObserver(([e])=>{visible=e.isIntersecting;schedule()},{threshold:.12}).observe(root);
control.hidden=false;updatePlay();show(0);schedule();
})();

/* Chang•Bird: keep the original 6×5 atlas and blend adjacent poses on a single
   transparent canvas. No sprite sheet scrolling or mismatched row transitions. */
(()=>{'use strict';
const sprite=document.querySelector('.v5-assist-sprite'),script=document.currentScript;
if(!sprite||!script)return;
const atlas=new Image(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const columns=6,rows=5,frames=columns*rows,frameTime=100;
atlas.addEventListener('load',()=>{
  if(atlas.naturalWidth!==1374||atlas.naturalHeight!==1145)return;
  const size=atlas.naturalWidth/columns,canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx)return;
  const draw=(index,mix)=>{
    const next=(index+1)%frames;
    const paint=(i)=>ctx.drawImage(atlas,(i%columns)*size,Math.floor(i/columns)*size,size,size,0,0,size,size);
    ctx.clearRect(0,0,size,size);
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1-mix;paint(index);
    // Add premultiplied color and alpha to blend without fading the silhouette
    // into the page or displaying neighboring atlas cells.
    if(mix>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=mix;paint(next)}
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
  };
  let raf=0,epoch=performance.now();
  const tick=now=>{
    raf=0;
    if(reduced.matches||document.hidden)return;
    const phase=Math.max(0,now-epoch)/frameTime,whole=Math.floor(phase);
    const t=Math.min(1,Math.max(0,(phase-whole-.12)/.76));
    draw(whole%frames,t*t*(3-2*t));
    raf=requestAnimationFrame(tick);
  };
  const refresh=()=>{
    if(raf)cancelAnimationFrame(raf);
    raf=0;epoch=performance.now();draw(0,0);
    if(!reduced.matches&&!document.hidden)raf=requestAnimationFrame(tick);
  };
  draw(0,0);sprite.appendChild(canvas);sprite.dataset.blended='true';
  if(reduced.addEventListener)reduced.addEventListener('change',refresh);
  else if(reduced.addListener)reduced.addListener(refresh);
  document.addEventListener('visibilitychange',refresh);
  refresh();
},{once:true});
atlas.src=new URL('v5/chang-bird-footer-atlas.webp',script.src).href;
})();
