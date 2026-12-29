/* One spring for everything that moves under the remote. Each move is worked out once, from wherever the
   element is and however fast it is already going, then handed to the compositor as a finished animation.
   So any press can interrupt any other without a jolt, and nothing runs per frame in script.
   gain: the tile taking focus. lose: the one letting go, quicker and never bouncing.
   page: rows moving, on the same spring as the tile so the two read as one movement.
   arrange: tiles making room for one another.
   arrive: the apps coming up over the picture, and the same path back down.
   glide: something large going to its place on the wall, when nobody is waiting for it.
   drift: a few pixels for the panel's sake while nobody is choosing, too slow to notice. */
window.Motion=(function(){
  'use strict';
  var feel={speed:260,bounce:.2,release:180,held:120,arrive:460,arrange:260},still=false,holding=false,lastKey='',lastAt=0,KEY='__motion';
  var calm=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
  var write={scale:function(x){return'scale('+x[0].toFixed(4)+')'},y:function(x){return'translateY('+x[0].toFixed(2)+'px)'},xy:function(x){return'translate('+x[0].toFixed(2)+'px,'+x[1].toFixed(2)+'px)'}};
  function at(m,t){var w=m.w,z=m.z,e=Math.exp(-z*w*t),out={x:[],v:[]};
    m.to.forEach(function(goal,i){var x0=m.from[i]-goal,v0=m.v[i];
      if(z>=1){var b=v0+w*x0;out.x.push(goal+e*(x0+b*t));out.v.push(e*(b-w*(x0+b*t)));return}
      var d=w*Math.sqrt(1-z*z),k=(v0+z*w*x0)/d,c=Math.cos(d*t),s=Math.sin(d*t);out.x.push(goal+e*(x0*c+k*s));out.v.push(e*((k*d-z*w*x0)*c-(x0*d+z*w*k)*s))});return out}
  function to(el,target,kind,how){
    target=[].concat(target);var old=el[KEY],now={x:target,v:target.map(function(){return 0})};
    if(old){if(!still&&old.to.join()===target.join())return;
      var t=old.run&&old.run.playState==='running'?(old.run.currentTime||0)/1000:-1;now=t<0?{x:old.to,v:now.v}:at(old,t)}
    var ms=kind==='drift'?5000:kind==='glide'?1500:kind==='arrive'?feel.arrive:kind==='arrange'?feel.arrange:holding?feel.held:kind==='lose'?feel.release:feel.speed;
    var m=el[KEY]={from:now.x,v:now.v,to:target,w:2*Math.PI/(ms/1000),z:holding||kind!=='gain'?1:1-Math.min(.6,feel.bounce)};
    el.style.transform=write[how](target);
    if(old&&!still&&!calm&&el.animate){
      var small=how==='scale'?.0004:.25,frames=[],step=kind==='drift'?.1:kind==='glide'?1/30:1/60,quiet=0,i=0;
      for(;i<90&&quiet<3;i++){var p=at(m,i*step),far=0;frames.push({transform:write[how](p.x)});p.x.forEach(function(v,n){far=Math.max(far,Math.abs(v-target[n]))});quiet=far<small?quiet+1:0}
      frames.push({transform:write[how](target)});
      m.run=el.animate(frames,{duration:(frames.length-1)*step*1000,easing:'linear'})}
    if(old&&old.run)old.run.cancel()}
  // A held key repeats much faster than anyone taps: move short and flat so it keeps up.
  function key(e){var now=Date.now();holding=!!e.repeat||e.key===lastKey&&now-lastAt<90;lastKey=e.key;lastAt=now}
  // The key that wakes the screen only wakes it: holding it a moment too long must not also move you.
  var waking='',wakingAt=0;
  function woke(e){waking=e.key;wakingAt=Date.now()}
  function spent(e){if(!waking)return false;var gone=e.key!==waking||Date.now()-wakingAt>700;wakingAt=Date.now();if(gone)waking='';return!gone}
  document.addEventListener('keyup',function(){waking=''},true);

  /* A new picture fades in on top of the old one, which stays whole until it is covered, so the
     light never dips halfway. Pressing quickly just lays the next one on top. */
  /* Lets go of what a part of the page was holding. Taking a canvas or a picture off the page does not free it: a browser gets round to that
     in its own time, and one screen's worth is thirty-six megabytes, which a television may not have twice. */
  function release(node){[].concat(node,[].slice.call(node.querySelectorAll('*'))).forEach(function(e){if(e.tagName==='CANVAS')e.width=e.height=0;else if(e.style&&e.style.backgroundImage)e.style.backgroundImage='none'})}
  function dissolve(parent,layer,ms,then){
    var under=[].slice.call(parent.children);parent.appendChild(layer);
    function done(){under.forEach(function(u){if(u.parentNode===parent){parent.removeChild(u);release(u)}});if(then)then()}
    if(calm||!layer.animate)return done();
    layer.animate([{opacity:0},{opacity:1}],{duration:ms,easing:'cubic-bezier(.4,0,.6,1)'}).onfinish=done}

  /* Whatever goes on by itself for hours: the slow push into a picture, cloud, glints, the shimmer of stars. It is so slow that fifteen steps a second
     look the same as sixty. One clock moves all of it, all at once, so the television puts the screen together fifteen times a second and rests
     in between, or thirty while rain or snow falls. Left to itself a browser would work through every frame, even those where nothing moves. */
  var TICK=1000/15,slow=[],clock=0,pace=0,odd=false;
  function beat(){if(document.hidden){clearInterval(clock);clock=0;return}slow=slow.filter(function(s){return!s.over&&s.el.isConnected});var quick=slow.some(function(s){return s.quick});odd=!odd;if(quick!==(pace<TICK))wind();var now=performance.now(),any=false;
    if(changing){var t=Math.min(1,(now-changing.at)/changing.ms);rate=changing.from+(wanted-changing.from)*t;if(t===1)changing=null}
    slow.forEach(function(s){var by=s.drift?rate:s.held?0:1;if(!by)return;any=true;if(s.quick)s.run.currentTime+=TICK/2;else if(!quick||odd)s.run.currentTime+=TICK*by});if(!any&&!changing){clearInterval(clock);clock=0}}
  function wind(){var p=slow.some(function(s){return s.quick})?TICK/2:TICK;if(document.hidden||clock&&p===pace)return;clearInterval(clock);pace=p;clock=setInterval(beat,p)}
  document.addEventListener('visibilitychange',wind);
  // at: how far round it begins, 0 to 1.
  function slowly(el,frames,how,at){how.iterations=Infinity;var s={el:el,run:el.animate(frames,how),held:false,over:false,quick:how.quick};s.run.pause();s.run.currentTime=(at||0)*how.duration;slow.push(s);wind();
    s.cancel=function(){s.over=true;s.run.cancel()};s.pause=function(){s.held=true};s.play=function(){s.held=false;wind()};s.at=function(){return(s.run.currentTime||0)/how.duration%1};return s}
  /* The push gathers speed when the icons have gone and eases to a stop when they come back, instead of starting and stopping dead. */
  var rate=0,wanted=0,changing=null;
  function drift(layer,to,seconds){
    if(calm||!layer.animate||to<=1)return;
    // Kept as it was drawn: otherwise the whole picture is drawn afresh at its new size when the drift stops, just as someone picks up the remote.
    layer.style.willChange='transform';
    slowly(layer,[{transform:'scale(1)'},{transform:'scale('+to+')'}],{duration:seconds*1000,direction:'alternate',easing:'ease-in-out'}).drift=true}
  function flow(on){wanted=on?1:0;changing={from:rate,at:performance.now(),ms:on?2400:320};wind()}
  // Out of sight: everything stops where it is.
  function halt(){rate=wanted=0;changing=null}
  document.addEventListener('keydown',key,true);
  document.addEventListener('keyup',function(){holding=false;lastKey=''},true);
  return{feel:feel,to:to,dissolve:dissolve,release:release,drift:drift,slowly:slowly,flow:flow,halt:halt,woke:woke,spent:spent,
    // Puts things in place without moving them, for changes nobody can see.
    still:function(f){still=true;f();still=false},press:function(el,size){to(el,1+(size-1)*.35,'lose','scale')}}
})();
