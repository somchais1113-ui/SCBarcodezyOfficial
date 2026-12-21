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
