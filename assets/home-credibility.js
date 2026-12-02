'use strict';
(()=>{const root=document.querySelector('.home-supported');if(!root)return;const button=root.querySelector('.brand-motion-toggle'),motion=window.matchMedia('(prefers-reduced-motion: reduce)');let manual=false,visible=true;
function sync(){root.classList.toggle('is-paused',manual||!visible||document.hidden||motion.matches);button.hidden=motion.matches;button.setAttribute('aria-pressed',String(manual));button.setAttribute('aria-label',manual?'เล่นการเลื่อนโลโก้':'หยุดเลื่อนโลโก้');button.firstElementChild.textContent=manual?'▶':'Ⅱ';}
button.addEventListener('click',()=>{manual=!manual;sync()});document.addEventListener('visibilitychange',sync);if(motion.addEventListener)motion.addEventListener('change',sync);else motion.addListener(sync);if('IntersectionObserver' in window){new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()},{threshold:.05}).observe(root)}sync();
})();
