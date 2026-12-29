// Plain Air. The sky over a place as it is now: the hour, the weather, the moon, the planets and the stars,
// By day it faces the light. After dark it turns to the Moon and planets.
(function(){
  'use strict';
  var H=window.Home,WEATHER={'live':null,'clear':[0,'clear'],'some clouds':[.45,'cloudy'],'cloudy':[.95,'cloudy'],'fog':[.6,'fog'],'rain':[1,'rain'],'snow':[1,'snow']};
  var opt={mark:84,height:150,gap:32,raise:0,time:'now',hour:21,month:new Date().getMonth()+1,weather:'live',face:'best view',labels:'brightest',stars:5.4,hills:1.500,bodies:1,meteors:true,moves:true},sky,veil,twinkle,fall,grid,says,time,tools,timer,look=null,feature=null,falling,shimmer,streaks,next,wind,air,blown,where,folding,water,glints=[],plane,calm=!!window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
  function when(){if(opt.time==='now')return Date.now();var t=Date.UTC(new Date().getFullYear(),opt.month-1,15,0,opt.hour*60);return t-Sky.ahead(t)}
  function weather(){var w=WEATHER[opt.weather];var v=w?{cover:w[0],kind:w[1],weight:1}:Weather.sky();if(v.told===undefined)v.told=v.cover;return v}
  function clock(ms){var d=Sky.local(ms);return(d.getUTCHours()%12||12)+':'+('0'+d.getUTCMinutes()).slice(-2)}
  // A place with a famous view keeps it. Elsewhere it follows the light, and after dark the Moon and planets.
  function facing(m){var here=Sky.here();if(opt.face==='best view'&&here.view!==undefined)return here.view;
    if(opt.face!=='the light'&&opt.face!=='best view')return{north:0,east:90,south:180,west:270}[opt.face];
    if(m.sun.alt>-9)return m.sun.az-16;
    return feature?feature.az:180}
  function words(m,w){
    var here=Sky.here(),e=Sky.edges(m.ms),dark=m.sun.alt<-9&&w.kind!=='rain'&&w.kind!=='snow'&&w.kind!=='fog'&&w.cover<.8,first={fog:'Fog',rain:'Rain',snow:'Snow'}[w.kind]||(w.told>.8?'Overcast':w.told>.3?'Some clouds':'Clear'),then;
    var live=Platform.weather();if(live&&opt.time==='now'&&opt.weather==='live')first+=', '+live.degrees+'°';
    if(!here.home)first+=(here.name==='Mount Fuji'?' at ':' in ')+here.name;
    // Nobody has told us the weather, so nothing is said about it.
    if(w.unknown)first=here.home?'':here.name;
    if(dark){var s=Sky.shower(m.ms),who=feature&&Math.abs(((feature.az-look+540)%360)-180)<(Sky.here().half||60)?feature.who.slice(0,2).map(function(b){return b.name}).reverse():[],over=who.length&&here.mark&&Math.abs(((feature.az-here.markAz+540)%360)-180)<15;
      if(s)then=s.name+' meteors tonight';else if(who.length){then=who.join(' and ')+(over?' over '+here.mark:' in the '+Sky.compass(feature.az));then=then.charAt(0).toUpperCase()+then.slice(1)}else then='Sunrise at '+clock(Sky.edges(m.ms+86400000).rise)}
    else then=!e.rise&&!e.set?(m.sun.alt>0?'The Sun does not set today':'The Sun does not rise today'):m.ms<e.rise?'Sunrise at '+clock(e.rise):m.ms<e.set?'Sunset at '+clock(e.set):m.moon.alt>0&&m.moon.lit>.05&&w.told<.8&&w.kind!=='rain'&&w.kind!=='snow'&&w.kind!=='fog'?'Moon '+Math.round(m.moon.lit*100)+'% full':'Sunrise at '+clock(Sky.edges(m.ms+86400000).rise);
    says.innerHTML=first+'<i>'+then+'</i>'}
  // When the hills of the person's own town have been measured, they take their place.
  Town.listen(function(t){if(Sky.here()===t&&H.name==='pleinair'&&!H.asleep()&&!playing&&!trip)render(2500)});
  // A whole day in half a minute, wherever you are standing. Any key, or the button again, ends it.
  var playing=0;
  function playDay(){if(playing)return endDay();arrived();if(air)still();var t0=performance.now(),from=opt.time==='choose'?opt.hour:(function(){var d=Sky.local(Date.now());return d.getUTCHours()+d.getUTCMinutes()/60})(),was={time:opt.time,hour:opt.hour},c=document.createElement('canvas'),w=weather();
    if(!H.resting)H.rest(true);sky.appendChild(c);if(shimmer)shimmer.cancel();clearTimeout(next);opt.time='choose';H.stage().classList.add('day');
    playing={was:was,canvas:c};(function step(){if(!playing)return;var h=(performance.now()-t0)/30000*24;if(h>=24)return endDay();opt.hour=(from+h)%24;
      var m=Sky.moment(when()),to=(feature=m.sun.alt<-9?Sky.company(m):null,facing(m)),d=((to-look+540)%360)-180;look+=Math.max(-.6,Math.min(.6,d*.05));
      var b=brush(m,w);b.sharp=Math.min(1,b.sharp);SkyPaint.paint(c,b);says.innerHTML=clock(m.ms)+(d=new Date(m.ms),Sky.local(m.ms).getUTCHours()<12?' am':' pm')+'<i>'+Sky.here().name+'</i>';playing.frame=requestAnimationFrame(step)})()}
  function endDay(){if(!playing)return;cancelAnimationFrame(playing.frame);opt.time=playing.was.time;opt.hour=playing.was.hour;playing=0;H.stage().classList.remove('day');render(900)}
  /* Another hour is not cut to but travelled to, with the light, the stars and the cloud passing on the way. An earlier
     hour is reached by going on through midnight, unless the dial is only being drawn back a little. */
  var DAY=86400000,shown=0,trip=null;
  // It waits for everything asked for at once, so that choosing an hour does not first set off for another.
  var going=0;
  function travel(){if(H.name!=='pleinair'||playing||H.asleep())return;
    var to=when(),d=((to-(trip?trip.to:shown))%DAY)/DAY*24;if(d<-2)d+=24;if(trip){trip.left+=d;trip.to=to;return}if(Math.abs(d)<.05)return render(250);
    var c=document.createElement('canvas'),t0=performance.now(),from=where===undefined?undefined:air?drifted():where,gone=0;still();hold();water.style.display='none';sky.appendChild(c);
    trip={to:to,left:d,frame:0};(function step(){if(!trip)return;var t1=performance.now(),dt=Math.min(400,t1-t0),go=trip.left*(1-Math.exp(-dt/520)),most=dt*.0055;t0=t1;go=Math.max(-most,Math.min(most,go));trip.left-=go;gone+=go;
      if(Math.abs(trip.left)<.02){arrived();return render(500)}
      var m=Sky.moment(trip.to-trip.left*DAY/24),w=weather(),aim=(feature=m.sun.alt<-9?Sky.company(m):null,facing(m)),turn=((aim-look+540)%360)-180,b;look+=Math.max(-1.200,Math.min(1.200,turn*.08));
      b=brush(m,w);b.sharp=Math.min(1,b.sharp);if(from!==undefined)b.at=where=((from+gone*132/2300)%1+1)%1;SkyPaint.paint(c,b);words(m,w);trip.frame=requestAnimationFrame(step)})()}
  function arrived(){clearTimeout(going);if(trip)cancelAnimationFrame(trip.frame);trip=null}
  /* How bright the painted sky is behind each group of words, read back from the painting itself: all of them drawn small, one below
     the other, and read once. The sheet they are drawn on is larger than it need be, so that a browser keeps it on the graphics chip
     with the sky. Drawn on a small one, the whole sky would first be fetched back into memory, once for each group. */
  var probe=document.createElement('canvas');probe.width=320;probe.height=240;
  function read(c){var q=c.width/(1920+2*H.bleed.x),p=probe.getContext('2d'),spots=[[90,70,400,60],[1080,68,760,64],[96,900,460,90]],d,light;
    spots.forEach(function(s,i){p.drawImage(c,(s[0]+H.bleed.x)*q,(s[1]+H.bleed.y)*q,s[2]*q,s[3]*q,0,i*4,16,4);
      if(air){var half=air.sheet.width/2,k=half/air.wide,tall=air.sheet.height/air.high;p.globalAlpha=air.much;p.drawImage(air.sheet,drifted()*half+(s[0]+H.bleed.x)*k,(s[1]-air.top)*tall,s[2]*k,s[3]*tall,0,i*4,16,4);p.globalAlpha=1}});
    d=p.getImageData(0,0,16,12).data;function lin(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)}
    light=spots.map(function(s,n){var sum=0;for(var i=n*256;i<n*256+256;i+=4)sum+=.2126*lin(d[i])+.7152*lin(d[i+1])+.0722*lin(d[i+2]);return sum/64});
    H.ink([time,tools],[light[0],light[1]],0,true);H.ink(says,light[2])}
  function brush(m,w,only){return{moment:m,look:look,cover:w.cover,kind:w.kind,weight:w.weight,labels:opt.labels,stars:opt.stars,hills:opt.hills,bodies:opt.bodies,width:1920,height:1080,bleed:H.bleed,sharp:Math.max(1,Math.min(2.700,(window.devicePixelRatio||1)*(H.scale||1))),only:only}}
  /* Painted only when nothing is being chosen, or when something asked for has changed. At once (1) means onto the canvas that is up:
     a second one the size of the screen is only needed to fade from one sky to the next. */
  var painted='';
  function kind(w){return[Sky.here().name,w.kind,w.cover,w.weight].join()}
  // Whether the sky that is up is still the one outside, near enough.
  function current(){return Math.abs(when()-shown)<300000&&painted===kind(weather())}
  function render(ms){
    if(trip)return;
    var m=Sky.moment(shown=when()),w=weather();painted=kind(w);
    feature=m.sun.alt<-9?Sky.company(m):null;
    var to=facing(m),moved=look===null||Math.abs(((to-look+540)%360)-180)>4;look=to;
    var fade=moved?Math.max(ms||0,900):ms===undefined?700:ms,up=ms<=1&&sky.lastChild,c=up||document.createElement('canvas'),b=brush(m,w);if(up)fade=1;b.air=H.resting&&opt.moves&&!calm&&!playing&&!!c.animate;b.at=where=air?drifted():where;SkyPaint.paint(c,b);blow(b.drift,fade);if(!up)Motion.dissolve(sky,c,fade);read(c);
    words(m,w);twinkling(m,w);raining(w);glinting(m,w)}
  /* What moves by itself, and only while nobody is choosing. The cloud, or a bank of fog, is lifted off the painting and
     drifts on a layer of its own. When the apps come back it stops where it is, and once they have landed it is laid
     back into the painting, so there is again one still picture behind them. */
  function drifted(){return blown?blown.at():0}
  function blow(d,ms){clearTimeout(folding);
    if(!d){if(air)still();return}
    var fresh=!air||air.wide!==d.wide||air.pace!==d.pace||air.top!==d.top;if(air&&air!==d)air.sheet.width=0;air=d;var c=wind.firstChild,x=c.getContext('2d');c.width=d.sheet.width;c.height=d.sheet.height;x.drawImage(d.sheet,0,0);d.sheet.width=d.sheet.height=0;d.sheet=c;
    wind.style.display='';wind.style.opacity=d.much;if(!fresh){blown.play();return}
    if(blown)blown.cancel();c.style.left=-H.bleed.x+'px';c.style.top=d.top+'px';c.style.width=d.wide*2+'px';c.style.height=d.high+'px';var long=d.wide/d.pace*1000;
    blown=Motion.slowly(c,[{transform:'translateX(0)'},{transform:'translateX('+-d.wide+'px)'}],{duration:long},d.at);
    wind.animate([{opacity:0},{opacity:d.much}],{duration:Math.max(1,ms),easing:'cubic-bezier(.4,0,.6,1)'})}
  function still(){clearTimeout(folding);if(blown)where=drifted(),blown.cancel();if(air)air.sheet.width=0;if(wind)Motion.release(wind);blown=air=null;if(wind)wind.style.display='none'}
  function fold(){if(!air||H.resting)return;var c=sky.lastChild,d=air,x=c&&c.getContext('2d'),W=1920+2*H.bleed.x,at=drifted();if(x){x.globalAlpha=d.much;x.drawImage(d.sheet,at*d.sheet.width/2,0,W/d.wide*d.sheet.width/2,d.sheet.height,-H.bleed.x,d.top,W,d.high);x.globalAlpha=1}still()}
  // Glints on open water come and go, two sets by turns.
  function glinting(m,w){var here=Sky.here(),on=H.resting&&opt.moves&&!calm&&!playing&&here.sea&&here.sea.indexOf('1')>=0&&w.kind!=='fog'&&w.kind!=='rain'&&w.kind!=='snow';water.style.display=on?'':'none';if(!on)return dull();
    [0,1].forEach(function(n){var c=water.children[n],b=brush(m,w,'water');b.sharp=1;b.seed=500+n*300;SkyPaint.paint(c,b);if(!glints[n])glints[n]=Motion.slowly(c,[{opacity:0},{opacity:.85},{opacity:0}],{duration:9000+n*2600,easing:'ease-in-out',delay:n*4200,fill:'backwards'})})}
  function dull(){glints.forEach(function(a){a.cancel()});glints=[]}
  // Very rarely, after dark, the lights of a plane a long way off.
  function fly(first){clearTimeout(plane);if(!H.resting||!opt.moves||calm)return;plane=setTimeout(function(){var m=Sky.moment(when()),w=weather();
      if(H.resting&&!document.hidden&&!playing&&m.sun.alt<-8&&w.cover<.6&&w.kind!=='fog'&&streaks.animate){var d=document.createElement('div'),y=170+Math.random()*250,rise=(Math.random()-.5)*150,left=Math.random()<.5,a=-40-H.bleed.x,z=1960+H.bleed.x;d.className='plane';d.innerHTML='<i></i>';streaks.appendChild(d);
        d.firstChild.animate([{opacity:0},{opacity:0,offset:.86},{opacity:1,offset:.9},{opacity:0}],{duration:1500,iterations:Infinity});
        d.animate([{transform:'translate('+(left?a:z)+'px,'+y+'px)'},{transform:'translate('+(left?z:a)+'px,'+(y+rise)+'px)'}],{duration:95000+Math.random()*40000}).onfinish=function(){d.remove()}}
      fly()},(first?45+Math.random()*90:240+Math.random()*360)*1000)}
  // Everything that moves by itself stops here.
  function hold(){clearTimeout(next);clearTimeout(plane);[shimmer,falling].forEach(function(a){if(a)a.cancel()});shimmer=falling=null;dull();if(streaks)streaks.innerHTML='';[twinkle,fall,water].forEach(function(e){if(e)Motion.release(e)})}
  // A few stars shimmer, and rain or snow falls, only while you are looking at the sky.
  function twinkling(m,w){if(shimmer)shimmer.cancel();shimmer=null;if(!H.resting||m.sun.alt>-9||w.cover>.7||w.kind==='fog')return;
    // A sheet of a few soft stars needs no more than one dot for each of the page's own.
    var few=brush(m,w,'twinkle');few.sharp=1;SkyPaint.paint(twinkle,few);if(twinkle.animate)shimmer=Motion.slowly(twinkle,[{opacity:0},{opacity:.95},{opacity:.2},{opacity:.8},{opacity:0}],{duration:9000,easing:'ease-in-out',delay:900})}
  // A shooting star now and then; often, on the real nights of a shower.
  function wish(){clearTimeout(next);if(!H.resting||!opt.meteors)return;var m=Sky.moment(when()),w=weather(),s=Sky.shower(m.ms),gap=s?14+500/s.rate:55;
    next=setTimeout(function(){if(H.resting&&!document.hidden&&m.sun.alt<-11&&w.cover<.6&&w.kind!=='fog'&&streaks.animate){var d=document.createElement('div');d.className='meteor';var a=18+Math.random()*34,left=Math.random()<.5;d.style.left=300+Math.random()*1200+'px';d.style.top=60+Math.random()*330+'px';streaks.appendChild(d);var t='rotate('+(left?180-a:a)+'deg) translateX(',far=320+Math.random()*260;
      d.animate([{transform:t+'0px) scaleX(.2)',opacity:0},{opacity:.95,offset:.25},{transform:t+far+'px) scaleX(1)',opacity:0}],{duration:620+Math.random()*500,easing:'cubic-bezier(.2,.5,.5,1)'}).onfinish=function(){d.remove()}}
      wish()},(gap*(.5+Math.random()))*1000)}
  function raining(w){if(falling)falling.cancel();falling=null;fall.style.display='none';if(!H.resting||w.kind!=='rain'&&w.kind!=='snow')return;fall.style.display='';
    var c=fall.firstChild,x,snow=w.kind==='snow';c.width=960;c.height=1080;x=c.getContext('2d');for(var i=0;i<(snow?190:230);i++){var a=Math.random()*960,b=Math.random()*540,l=snow?1+Math.random()*1.600:9+Math.random()*20;[0,540].forEach(function(o){x.beginPath();if(snow){x.fillStyle='rgba(255,255,255,'+(.3+Math.random()*.4)+')';x.arc(a,b+o,l,0,7);x.fill()}else{x.strokeStyle='rgba(222,232,242,'+(.09+(i%7)*.022)+')';x.lineWidth=.8;x.moveTo(a,b+o);x.lineTo(a-l*.12,b+o+l);x.stroke()}})}
    if(c.animate)falling=Motion.slowly(c,[{transform:'translateY(0)'},{transform:'translateY(50%)'}],{duration:snow?14000:1100,quick:true})}
  function go(name){Weather.stand(name);if(Weather.place()===Sky.here())return;arrived();Sky.stand(Weather.place());look=null}
  // The dark behind the apps starts with the row, takes as long as the row does, and deepens a step with each one.
  function deep(){veil.style.opacity=H.resting?0:[0,.6,.84,1][Math.min(3,H.row())]}
  function o(name){return function(v){opt[name]=v}}

  H.directions.pleinair={
    name:'Plain Air',grow:1.09,idle:14,
    dials:{
     'Try a sky':[['place',function(){return Weather.place().name},PLACES.map(function(p){return p.name}),go],['time','now',['now','choose'],o('time')],['hour',21,0,23.75,.25,o('hour')],['month',new Date().getMonth()+1,1,12,1,o('month')],['weather','live',Object.keys(WEATHER),o('weather')],['clouds',function(){return Weather.clouds()},Weather.choices,function(x){Weather.setClouds(x)}],['face','best view',['best view','the light','north','east','south','west'],o('face')]],
     'Sky':[['labels','brightest',['none','brightest','all'],o('labels')],['faintest star',5.4,2,5.4,.1,o('stars')],['hill height',1.500,.6,2.5,.05,o('hills')],['planets and Moon',1,.6,3,.05,o('bodies')],['shooting stars',true,o('meteors')],['gentle movement',true,o('moves')],['words',34,26,64,1,'words','px']],
     'Apps':[['raise',0,-30,300,2,o('raise')],['height',150,100,220,1,o('height')],['gap',32,8,72,1,o('gap')],['corners',20,0,80,1,'radius','px'],['mark size',84,50,110,1,o('mark')]]},
    start:function(){
      look=null;Sky.stand(Weather.place());feature=null;shimmer=falling=null;sky=H.el('sky fill');air=blown=null;where=undefined;wind=H.el('wind','<canvas></canvas>');water=H.el('water','<canvas></canvas><canvas></canvas>');wind.style.display=water.style.display='none';twinkle=document.createElement('canvas');H.el('fill').appendChild(twinkle);twinkle.className='twinkle';streaks=H.el('streaks fill');fall=H.el('fall fill','<canvas></canvas>');veil=H.el('veil');
      time=H.el('when inkable',H.time);tools=H.el('tools inkable');says=H.el('says inkable');
      H.tools(tools,['Gallery','Inputs','Settings']);
      grid=H.grid({columns:5,left:96,width:1728,climbs:true,top:function(){return 1080-46-opt.raise-opt.height},height:function(){return opt.height},gap:function(){return opt.gap},
        face:function(a){return'<span>'+mark(a,opt.mark,'#f6f0e4')+'</span><span class="lit">'+mark(a,opt.mark,'#1a1714')+'</span>'}});
      timer=setInterval(function(){if(!H.asleep()&&!playing&&opt.time==='now'&&!document.hidden&&H.resting)render(1500)},60000);
      // Only the names of planets are painted in this face, so a sky without any need not be painted again.
      if(document.fonts&&!document.fonts.check('22px Newsreader'))document.fonts.load('22px Newsreader').then(function(){if(H.name==='pleinair'&&!H.asleep()&&!playing&&Sky.moment(shown).sun.alt<-2)render(1)})},
    stop:function(){if(playing){cancelAnimationFrame(playing.frame);opt.time=playing.was.time;opt.hour=playing.was.hour;playing=0}clearInterval(timer);arrived();still();hold();SkyPaint.clear()},
    focus:function(){grid.climb();deep()},
    asleep:function(){arrived();endDay();hold();if(blown)blown.pause()},
    /* Pressing Home must show it at once, so the sky is only painted again first if it is no longer the one outside. By then it is
       known whether the apps are coming up. */
    awake:function(){setTimeout(function(){if(H.name!=='pleinair'||H.asleep()||playing)return;if(!current()||H.resting&&H.settled)render(1);else words(Sky.moment(when()),weather());if(H.resting){wish();fly(true)}},0)},
    weather:function(){if(H.asleep())return;if(opt.weather!=='live'||playing)return;if(current())words(Sky.moment(when()),weather());else render()},
    // Buttons the panel shows for this theme alone.
    extra:[['Play a day',playDay]],
    rest:function(on){deep();if(!on){endDay();hold();water.style.display='none';if(blown){blown.pause();folding=setTimeout(function(){H.calm(fold)},700)}}},
    settled:function(){deep();if(playing)return;render(900);wish();fly(true)},
    turn:function(by){var f=['best view','the light','north','east','south','west'],i=f.indexOf(opt.face);opt.face=f[(i+by+6)%6];render(900)},
    resize:function(){if(look!==null)render(1)},
    layout:function(){if(playing)return;if(look===null)return render(600);clearTimeout(going);going=setTimeout(travel,0)}
  };
})();
