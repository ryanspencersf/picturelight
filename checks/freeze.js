/* What Home is doing when a frame is late. One expression, to be evaluated in Home on the television, with nothing else going on. It opens
   Sfumato, brings up a new picture, waits for all that follows, and then moves about. Nobody should touch the remote for the 25 seconds.
   It writes down every step as it goes, so if the television closes Home on the way, run it once more: it then only says how far it had
   got (died, with the steps), and does nothing else. It never saves the theme, so Home comes back as its owner left it.
   Gives {late: [[ms since the start, how long, what had just happened]], soft: how long each softened copy took, events}. */
(async()=>{const KEY='gallery-home-freeze',old=localStorage.getItem(KEY);if(old){localStorage.removeItem(KEY);return{died:true,steps:JSON.parse(old)}}
  const wait=n=>new Promise(r=>setTimeout(r,n)),t0=performance.now(),now=()=>Math.round(performance.now()-t0),events=[],late=[],soft=[],was=Home.name;let on=true,last=performance.now();
  const say=x=>{events.push([now(),x]);try{localStorage.setItem(KEY,JSON.stringify(events))}catch(e){}},key=k=>{for(const t of['keydown','keyup'])document.dispatchEvent(new KeyboardEvent(t,{key:k,bubbles:true}))};
  const frame=n=>{if(n-last>70)late.push([Math.round(last-t0),Math.round(n-last),(events.filter(e=>e[0]<=n-t0).slice(-2).map(e=>e[1]+' at '+e[0])).join(', ')]);last=n;if(on)requestAnimationFrame(frame)};
  const real=window.softCopy;window.softCopy=function(){const a=performance.now(),c=real.apply(null,arguments);soft.push([now(),Math.round(performance.now()-a)]);say('softened copy '+soft.length);return c};window.softCopy.grain=real.grain;
  say('was on '+was);if(was!=='sfumato')Home.go('sfumato');say('Sfumato asked for');await wait(4000);if(Home.resting)Home.rest(false);await wait(1500);
  const g=document.querySelector('#stage .gallery'),eye=new MutationObserver(l=>l.forEach(m=>{if(m.type==='childList'&&m.addedNodes.length)say('small picture up');if(m.type==='attributes'&&m.oldValue&&/url/.test(m.oldValue)&&m.oldValue.split('url(')[1]!==(m.target.getAttribute('style').split('url(')[1]))say('full picture up')}));eye.observe(g,{childList:true,subtree:true,attributes:true,attributeFilter:['style'],attributeOldValue:true});
  last=performance.now();requestAnimationFrame(frame);say('asked for a new picture');Home.show(1,true);await wait(9000);say('sideways');for(const k of['ArrowRight','ArrowRight','ArrowLeft','ArrowLeft']){key(k);await wait(330)}await wait(600);say('rows');for(const k of['ArrowDown','ArrowDown','ArrowUp','ArrowUp']){key(k);await wait(420)}await wait(1200);
  on=false;eye.disconnect();window.softCopy=real;if(was!=='sfumato')Home.go(was);localStorage.removeItem(KEY);return{late,soft,events}})()
