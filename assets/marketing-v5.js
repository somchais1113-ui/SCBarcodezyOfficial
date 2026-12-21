(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver'in window))return;const obs=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){e.target.classList.add('v5-visible');obs.unobserve(e.target)}},{threshold:.1});for(const el of document.querySelectorAll('.v5-main .v5-capabilities,.v5-main .v5-story,.v5-main .v5-approach,.v5-main .v5-about-work')){if(el.getBoundingClientRect().top>innerHeight+40){el.classList.add('v5-reveal');obs.observe(el)}}})();
/* Homepage product switching. Manual by default; user-selected autoplay pauses on interaction/off-screen. */
(()=>{
  const hero=document.getElementById('brand-hero');
  if(!hero||!hero.querySelector('.v5-product-tabs'))return;
  const tabs=[...hero.querySelectorAll('[role="tab"]')],panels=tabs.map(t=>document.getElementById(t.getAttribute('aria-controls'))),deck=hero.querySelector('.v5-hero-deck'),autoButton=hero.querySelector('.v5-hero-auto');
  let active=0,playing=false,timer=0,hover=false,focused=false,visible=true;
  const stopTimer=()=>{clearTimeout(timer);timer=0};
  function schedule(){stopTimer();if(!playing||hover||focused||!visible||document.hidden)return;timer=setTimeout(()=>{select((active+1)%tabs.length);schedule()},8000)}
  function setPlaying(value){playing=value;autoButton.setAttribute('aria-pressed',String(value));schedule()}
  function select(i){active=i;tabs.forEach((tab,j)=>{const on=i===j;tab.setAttribute('aria-selected',String(on));tab.tabIndex=on?0:-1;panels[j].classList.toggle('is-active',on);panels[j].setAttribute('aria-hidden',String(!on));panels[j].inert=!on})}
  tabs.forEach((t,i)=>{
    t.addEventListener('click',()=>{setPlaying(false);select(i)});
    t.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(i+1)%tabs.length;else if(event.key==='ArrowLeft')next=(i+tabs.length-1)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;event.preventDefault();setPlaying(false);select(next);tabs[next].focus()});
  });
  autoButton.addEventListener('click',()=>setPlaying(!playing));
  deck.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'){hover=true;schedule()}});
  deck.addEventListener('pointerleave',()=>{hover=false;schedule()});
  deck.addEventListener('focusin',()=>{focused=true;schedule()});
  deck.addEventListener('focusout',event=>{if(!deck.contains(event.relatedTarget)){focused=false;schedule()}});
  document.addEventListener('visibilitychange',schedule);
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()},{threshold:0.15}).observe(hero);
  select(0);
})();
