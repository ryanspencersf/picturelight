// Almanac. One sentence for these few days, over a long curve of light: the year, high at midsummer and low at midwinter, with
// today three quarters of the way along. The warm point on it is the time of day, from midnight at the left to midnight at the
// right, and its light is the Sun's: pale by day, amber as it comes and goes, blue and dim once it is down.
(function(){
  'use strict';
  var H=window.Home,D=Math.PI/180,DAY=86400000,opt={mark:80,height:134,gap:32,raise:0,ahead:0,tone:'season',time:'now',hour:12},ground,point,line,under,grid,timer,waking,drawn='';
  // Seventy-two short seasons for the hills of northern California, six to a month, after the old Japanese calendar.
  var SEASONS=['Frost waits in the shade until noon','Newts cross the wet road','The hills turn green overnight','Manzanita bells open in the cold','Owls call before the light','Rain finds the old creek bed',
    'Acacia turns the roadsides gold','Hummingbirds sit on the first eggs','Almond trees flower in a bare orchard','Frogs sing all night in the ditches','Milkmaids open under the oaks','The wind smells of plum blossoms',
    'Swallows come back to the bridge','New oak leaves, soft as ears','Poppies open when the sun arrives','Day and night weigh the same','Lizards do push-ups on the warm stones','Lupine runs down to the road',
    'Every hill is as green as it will be','Bees find the sage','Wild turkeys dance in the road','Goslings follow in a line','The last rain, perhaps','Grass heads silver in the wind',
    'Green lets go of the hilltops','Buckeyes light their candles','The creek goes quiet','Foxtails catch in every sock','Fawns lie still in the long grass','The hills are gold',
    'Fog comes in under the bridge','Dragonflies patrol the pond','Bay leaves warm in the canyon','The longest light','Crickets start at dusk','Thistledown crosses the valley',
    'Heat stands on the ridge','Blackberries darken by the creek','Madrone sheds its red bark','The buckeye drops its leaves early','Swifts turn high in the evening','Fog keeps the morning cool',
    'Tomatoes, finally','Meteors over the dry grass','The oaks hold still at noon','Yellowjackets come to every table','Quail move in single file','The light begins to lean',
    'Tarantulas go walking','Grapes come in from the valley','Hawks drift south along the ridge','Sparrows return with their three sad notes','Night draws level with the day','Acorns tick on the roof',
    'A dry wind from the east','Cranes come down to the delta','Pumpkins, and woodsmoke','Poison oak turns the finest red','Monarchs gather in the eucalyptus','First rain, and the smell of it',
    'Leaves let go of the bigleaf maple','Salmon come up the creek','Mushrooms lift the wet leaves','Persimmons hang on a bare tree','Geese go over after dark','A thin green under the gold',
    'Toyon berries redden','Robins arrive in a crowd','Mist lies along the river','The dark comes early to supper','The sun turns back','Fog fills the valley and leaves the peaks'];
  // Three to a month for the rest of the temperate world, true in most of it, and turned round by half a year south of the line.
  var ELSEWHERE=['Frost draws on the window','Bare branches, and every star','The light comes back by minutes','Snowdrops, if you look down','Ice goes soft at the edges','One bird tries a few notes','Buds, tight as fists','Wind dries the fields','Day and night weigh the same',
    'Rain, then sun, then rain','Blossoms before the leaves','No two trees the same green','Lilac over the wall','Bees find the open flowers','Evenings long enough to sit out','Roses, all at once','Swallows, late into the light','The longest light',
    'Cut grass and warm stone','Thunder, somewhere else','Crickets take over the night','Blackberries, if you are quick','Meteors, if you stay up','The light begins to lean','Apples, and wasps in the apples','Mist lies in the low fields','Night draws level with the day',
    'The first tree turns','Geese go over after dark','Leaves let go in the wind','Woodsmoke, and early lamps','Rain has the whole day','The dark comes early to supper','Breath shows in the morning','Stars before dinner','The sun turns back'];
  // Between the tropics the year turns on other things.
  var WARM=['Night falls all at once','Clouds build by the afternoon','Warm stone, long after dark','The Moon lies on its back','Rain on the big leaves','The morning is the cool part','Shade worth crossing the road for','Lightning without a sound','The sun stands almost overhead','Something is always in flower','Stars close to the rooftops','Twelve hours of light, near enough'];
  // For each month: the sky overhead, the sky where it meets the hill, and the hill. Dark enough for a room at night.
  var TONES=[[[7,11,20],[36,50,76],[13,18,29]],[[8,13,20],[40,60,76],[13,21,28]],[[7,16,18],[42,76,72],[12,26,26]],[[8,18,16],[52,86,66],[14,29,24]],[[12,18,15],[82,92,60],[22,27,20]],[[15,15,14],[112,90,52],[29,24,18]],[[17,13,14],[122,78,52],[31,22,19]],[[17,12,15],[120,68,58],[31,20,20]],[[16,12,17],[108,62,68],[28,19,23]],[[14,11,18],[92,56,78],[25,18,27]],[[11,11,20],[66,58,88],[20,18,29]],[[7,11,20],[38,50,80],[13,17,29]]];
  // Sunrise and sunset by formula, in local hours: close to a minute, and quick enough for a whole year at once.
  function sun(ms){var n=ms/DAY+2440587.5-2451545,L=280.46+.9856474*n,g=(357.528+.9856003*n)*D,l=(L+1.915*Math.sin(g)+.02*Math.sin(2*g))*D,e=23.439*D,dec=Math.asin(Math.sin(e)*Math.sin(l)),ra=Math.atan2(Math.cos(e)*Math.sin(l),Math.cos(l))/D,
    eq=((L-ra+540)%360+360)%360-180,p=Sky.here().lat*D,c=(Math.sin(-.833*D)-Math.sin(p)*Math.sin(dec))/(Math.cos(p)*Math.cos(dec)),h=c>=1?0:c<=-1?12:Math.acos(c)/D/15,noon=12-Sky.here().lon/15-eq/15;
    return{noon:noon,half:h,dec:dec}}
  var TYPE={'Hanken Grotesk':['"Hanken Grotesk",sans-serif',300,'-.028em','29px','29px'],'Geist':['Geist,sans-serif',300,'-.035em','28px','28px'],'Instrument Serif':['"Instrument Serif",serif',400,'-.012em','36px','35px'],'Newsreader':['Newsreader,serif',300,'-.018em','32px','31px']};
  // Broken into lines of near equal length, so no word is ever left alone.
  function balance(){line.style.width='';var tall=line.offsetHeight,lo=420,hi=line.offsetWidth;if(tall<parseFloat(getComputedStyle(line).fontSize)*1.600)return;while(hi-lo>10){var mid=(lo+hi)/2;line.style.width=mid+'px';if(line.offsetHeight>tall||line.scrollWidth>mid+3)lo=mid;else hi=mid}line.style.width=Math.ceil(hi)+'px'}
  function now(){var n=Date.now()+opt.ahead*DAY;if(opt.time==='now')return n;var d=Sky.local(n);return n-(d.getUTCHours()+d.getUTCMinutes()/60+d.getUTCSeconds()/3600-opt.hour)*3600000}
  function nth(d){return Math.floor((Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-Date.UTC(d.getUTCFullYear(),0,1))/DAY)}
  // The next edge of the day: sunrise until the sun is up, sunset until it is down, then tomorrow's sunrise.
  function next(ms){var e=Sky.edges(ms);function at(w,x){var d=Sky.local(x);return w+' at '+(d.getUTCHours()%12||12)+':'+('0'+d.getUTCMinutes()).slice(-2)}
    if(e.rise&&ms<e.rise)return at('Sunrise',e.rise);if(e.set&&ms<e.set)return at('Sunset',e.set);var f=Sky.edges(ms+DAY);
    return f.rise?at('Sunrise',f.rise):sun(ms).half>6?'The sun stays up today':'The sun stays down today'}
  // How it speaks is one choice, kept for the whole Home.
  var KEY='gallery-home-voice',NAMES=['field notes'].concat(Object.keys(VOICES)),voice='a note to you';try{var had=localStorage.getItem(KEY);if(NAMES.indexOf(had)>=0)voice=had}catch(e){}
  function speak(v){if(NAMES.indexOf(v)<0)return;voice=v;try{localStorage.setItem(KEY,v)}catch(e){}if(H.name==='almanac'&&line&&line.isConnected)draw()}
  function season(d,ms){var here=Sky.here(),n=(nth(d)+(here.lat<0?183:0))%366,third=Math.min(35,Math.floor(n/(366/36))),far=Math.abs(here.lat);if(VOICES[voice])return VOICES[voice][third];
    if(far<23.5)return WARM[third%12];if(Town.apart(here,{lat:37.9,lon:-122.1})>300&&far>32&&far<60)return ELSEWHERE[third];if(Town.apart(here,{lat:37.9,lon:-122.1})<=300)return SEASONS[Math.min(71,Math.floor(nth(d)/(366/72)))];
    var h=sun(ms).half*2,s=sun(ms).half-sun(ms-DAY).half,t=Math.abs(s)*7200;return t<20?(h>12?'The light holds at its longest':'The dark holds at its deepest'):s>0?'The days are opening':'The days are drawing in'}
  // The Sun's height, in degrees, which gives the light its color.
  function high(ms){var s=sun(ms),h=(ms/3600000%24-s.noon)*15*D,p=Sky.here().lat*D;return Math.asin(Math.sin(p)*Math.sin(s.dec)+Math.cos(p)*Math.cos(s.dec)*Math.cos(h))/D+.833}
  // The curve, by the length of the day: today is at HERE, and a year is as wide as the screen.
  var HERE=1376,HOUR=80;
  function height(ms){return 756-Math.max(-3.8,Math.min(3.8,sun(ms).half*2-12))*17}
  function mix(a,b,k){k=Math.max(0,Math.min(1,k));return a.map(function(v,i){return v+(b[i]-v)*k})}
  function scene(ms){var d=Sky.local(ms),h=d.getUTCHours()+d.getUTCMinutes()/60+d.getUTCSeconds()/3600,start=ms-h*3600000,alt=high(ms),t=Math.max(0,Math.min(1,(alt+7)/14));
    function at(X){return height(start+DAY/2+(X-HERE)/1920*365.25*DAY)}
    return{x:h*HOUR,y:at(h*HOUR),at:at,alt:alt,start:start,glow:.2+.8*t,warm:mix(mix([112,128,176],[255,158,86],t),[255,214,160],alt/28)}}
  function draw(){
    var ms=now(),d=Sky.local(ms),said=season(d,ms),then=next(ms);if(line.textContent!==said){line.textContent=said;balance()}if(under.textContent!==then)under.textContent=then;
    var fine=Math.min(2,Math.max(1,(window.devicePixelRatio||1)*(H.scale||1))),day=[nth(d),d.getUTCFullYear(),Sky.here().name,Sky.here().lat,Sky.here().lon,opt.tone,H.bleed.x,H.bleed.y].join(),key=[day,fine.toFixed(2),Math.floor(ms/120000)].join();if(key===drawn)return;drawn=key;
    var s=scene(ms),same=land&&land.day===day;if(!same){if(land)land.a.width=land.b.width=0;land=lay(day,s,opt.tone==='black'?[[0,0,0],[40,40,44],[10,10,12]]:TONES[d.getUTCMonth()])}light(s,fine,same&&opt.time==='now')}
  function sheet(a,b){var c=document.createElement('canvas');c.width=a;c.height=b;return c}
  /* What lasts all day: the colors of the sky and of the hill, and the line between them. Worked out small, because they are smooth,
     and only once a day. */
  var land=null,grain=null,strips=0,SMALL=400;
  function lay(day,s,t){
    var L=-H.bleed.x-30,T=-H.bleed.y-90,W=1980+2*H.bleed.x,G=1260+2*H.bleed.y,w=SMALL,h=Math.round(w*G/W),k=W/w,black=opt.tone==='black',edge=[],p=[],i,o={day:day,L:L,T:T,W:W,G:G,w:w,h:h,k:k,path:p,edge:edge,sky:[],hill:[],a:sheet(w,h),b:sheet(w,h)};
    for(i=0;i<w;i++)edge.push(s.at(L+(i+.5)*k));for(i=-12;i<=W+12;i+=6)p.push([L+i,s.at(L+i)]);
    // Both depend only on how far a point is above or below the line, so a table by distance is all that is kept.
    for(i=0;i<=1300;i++){var q=Math.max(0,1-i/620);o.sky.push(mix(t[0],t[1],q*q*(3-2*q)*.62*(black?.35:1)));q=(1-.45*Math.min(1,i/420))*(black?.55:1);o.hill.push(t[2].map(function(v){return v*q}))}
    return o}
  // How the Sun's light falls away: round it in the sky, and down from the edge of the hill.
  var ROUND=[],DOWN=[];(function(){for(var i=0;i<=2400;i++)ROUND.push((.62*Math.exp(-i/95)+.3*Math.exp(-i*i/92000)+.07*Math.exp(-i*i/420000))*.72);for(i=0;i<=700;i++)DOWN.push(.34*Math.exp(-i/34)+.05*Math.exp(-i/160))})();
  function shine(s){var o=land,w=o.w,h=o.h,k=o.k,ax=o.a.getContext('2d'),bx=o.b.getContext('2d'),A=ax.createImageData(w,h),B=bx.createImageData(w,h),a=A.data,b=B.data,n=0,i,j,wide=[],r=s.warm[0],g=s.warm[1],u=s.warm[2];
    for(i=0;i<w;i++){var X=o.L+(i+.5)*k-s.x;wide.push([X*X*.42,Math.exp(-X*X/150000)*s.glow])}
    for(j=0;j<h;j++){var Y=o.T+(j+.5)*k,dy=(Y-s.y)*(Y-s.y)*1.150;for(i=0;i<w;i++,n+=4){var up=o.edge[i]-Y,c,m,d=Math.random()-.5;a[n+3]=b[n+3]=255;
      if(up>-1.500*k){c=o.sky[Math.min(1300,up>0?up|0:0)];m=ROUND[Math.min(2400,Math.sqrt(wide[i][0]+dy)|0)]*s.glow;a[n]=c[0]+(r-c[0])*m+d;a[n+1]=c[1]+(g-c[1])*m+d;a[n+2]=c[2]+(u-c[2])*m+d}
      // The hill's colors are laid under it as well: a graphics chip cuts a tall shape into slices, and the seams would show the sky.
      if(up<4*k){var sky=up>-1.500*k;up=up<0?-up:0;c=o.hill[Math.min(1300,up|0)];m=DOWN[Math.min(700,up|0)]*wide[i][1];b[n]=c[0]+(r-c[0])*m+d;b[n+1]=c[1]+(g-c[1])*m+d;b[n+2]=c[2]+(u-c[2])*m+d;if(!sky){a[n]=b[n];a[n+1]=b[n+1];a[n+2]=b[n+2]}}}}
    ax.putImageData(A,0,0);bx.putImageData(B,0,0)}
  /* The one canvas on the screen, at the screen's own pixels: the two sheets with a true edge between them, the line, and
     last a grain as fine as the pixels, so nothing bands and nothing is coarse. from and to: which part of its height, 0 to 1. */
  function lightUp(s,from,to){
    var o=land,L=o.L,T=o.T,W=o.W,G=o.G,c=ground.firstChild,z=c.width/W,x=c.getContext('2d',{alpha:false}),g,y0=Math.floor(c.height*from),y1=Math.ceil(c.height*to),top=T+y0/z,foot=T+y1/z,i;
    x.save();x.beginPath();x.rect(0,y0,c.width,y1-y0);x.clip();x.setTransform(z,0,0,z,-L*z,-T*z);x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';
    if(top<840)x.drawImage(o.a,L,T,W,G);if(foot>640){x.save();x.beginPath();x.moveTo(L-12,T+G+9);o.path.forEach(function(q){x.lineTo(q[0],q[1])});x.lineTo(L+W+12,T+G+9);x.clip();x.drawImage(o.b,L,T,W,G);x.restore()}
    if(foot>640&&top<840){
      // The line swells toward the Sun and thins away on both sides, as one shape, so its weight changes without a step.
      var half=function(X){return .6+1.700*Math.exp(-X*X/52000)},near=mix(s.warm,[255,240,220],.55).map(Math.round).join();g=x.createRadialGradient(s.x,s.y,0,s.x,s.y,1200);[[0,near,.98*Math.max(.55,s.glow)],[.16,near,.72*Math.max(.5,s.glow)],[.4,'244,224,200',.3],[1,'233,228,220',.12]].forEach(function(a){g.addColorStop(a[0],'rgba('+a[1]+','+a[2]+')')});x.fillStyle=g;x.beginPath();
      o.path.forEach(function(q,n){x[n?'lineTo':'moveTo'](q[0],q[1]-half(q[0]-s.x))});o.path.slice().reverse().forEach(function(q){x.lineTo(q[0],q[1]+half(q[0]-s.x))});x.closePath();x.fill();}
    if(!grain){grain=sheet(256,256);var gx=grain.getContext('2d'),im=gx.createImageData(256,256);for(i=0;i<im.data.length;i+=4){im.data[i]=im.data[i+1]=im.data[i+2]=Math.floor((Math.random()+Math.random())*2.200);im.data[i+3]=255}gx.putImageData(im,0,0)}
    x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='lighter';x.fillStyle=x.createPattern(grain,'repeat');x.fillRect(0,y0,c.width,y1-y0);x.restore()}
  function place(s){point.style.top=s.y.toFixed(1)+'px';point.style.left=(s.x-9).toFixed(1)+'px';point.style.background='rgb('+mix(s.warm,[255,236,214],.35).map(Math.round)+')';point.classList.toggle('low',s.alt<0)}
  /* Through the day the light moves by under three pixels every other minute. That is done in strips, a moment apart and only while the
     remote is quiet, so no single one is work a television would notice. Anything larger is done at once. */
  function light(s,fine,gently){clearTimeout(strips);var o=land,c=ground.firstChild,w=Math.round(o.W*fine),h=Math.round(o.G*fine),n=0,N=12;if(!c){c=sheet(w,h);ground.appendChild(c);gently=false}else if(c.width!==w||c.height!==h){c.width=w;c.height=h;gently=false}
    shine(s);if(!gently){lightUp(s,0,1);return place(s)}
    (function next(){if(H.name!=='almanac'||land!==o||H.asleep()){drawn='';return}lightUp(s,n/N,(n+1)/N);if(++n===7)place(s);if(n<N)strips=setTimeout(function(){H.quietly(next)},50)})()}
  /* The words stay between the clock and the hill, and the hill halfway between them and the first row of apps. As the apps climb they climb
     too, half as far, until there is no longer room for them. At rest the whole scene comes down toward the middle of
     the screen: straight down, on the same movement as the apps, and shifts a little every few minutes. */
  function settle(how){var y=H.resting?44+(how==='arrive'?0:[0,9,-9,4][Math.floor(Date.now()/180000)%4]):0,r=H.resting?0:H.row(),pitch=opt.height+opt.gap,space=1080-84-opt.raise-opt.height-124,left=space-r*pitch,p=H.stage().querySelector('.page'),need=line.offsetHeight+110;
    how=how||(H.resting?'drift':'page');p.style.height=space-56+'px';Motion.to(p,y-(left<need?Math.max(0,r-1):r)*pitch/2,how,'y');[point,ground,H.stage().querySelector('.when')].forEach(function(e,i){Motion.to(e,i<2||!H.resting?y:y-44,how,'y')});H.stage().classList.toggle('full',left<need)}
  function rows(how){settle(how);var r=H.resting?0:H.row(),c=H.stage().classList;c.toggle('up',r>0);c.toggle('up3',r>3)}
  function o(n){return function(v){opt[n]=v}}

  H.directions.almanac={
    name:'Almanac',scene:function(ms){return scene(ms===undefined?now():ms)},voices:function(){return{names:NAMES,now:voice,speak:speak}},grow:1.08,idle:44,
    dials:{
     'Try an hour':[['time','now',['now','choose'],o('time')],['hour',12,0,23.9,.1,o('hour')]],
     'Today':[['voice',function(){return voice},NAMES,speak],['type','Instrument Serif',Object.keys(TYPE),function(x){var t=TYPE[x];H.css('voice',t[0]);H.css('weight',t[1]);H.css('track',t[2]);H.css('small',t[3]);H.css('under',t[4])}],['words',116,48,140,2,'sentence','px'],['tone','season',['season','black'],o('tone')],['days ahead',0,0,365,1,o('ahead')],['place',function(){return Weather.place().name},PLACES.map(function(p){return p.name}),function(n){Weather.stand(n);Sky.stand(Weather.place())}]],
     'Apps':[['raise',0,0,200,2,o('raise')],['height',134,100,200,1,o('height')],['gap',32,8,72,1,o('gap')],['corners',20,0,80,1,'radius','px'],['mark size',80,50,110,1,o('mark')]]},
    start:function(){
      drawn='';land=null;Sky.stand(Weather.place());ground=H.el('ground fill');point=H.el('point');H.el('when',H.time);var tools=H.el('tools'),page=H.el('page','<h1 class="line"></h1><p></p>');line=page.firstChild;under=page.lastChild;
      var top=null;['Inputs','Settings'].forEach(function(n){var b=document.createElement('button');b.setAttribute('aria-label',n);b.innerHTML=H.icon(n,32);tools.appendChild(b);var i=H.add(b,{grow:1.1});top=top||i});H.playingLine(tools,top);
      grid=H.grid({columns:5,left:96,width:1728,climbs:true,top:function(){return 1080-84-opt.raise-opt.height},height:function(){return opt.height},gap:function(){return opt.gap},
        face:function(a){return'<span>'+mark(a,opt.mark,'#f3ede2')+'</span><span class="lit">'+mark(a,opt.mark,'#16181c')+'</span>'}});
      if(document.fonts)document.fonts.load('400 116px "Instrument Serif"').then(function(){if(H.name==='almanac')balance()});
      // At rest everything shifts by a few pixels now and then, so nothing stays still on an OLED for long.
      timer=setInterval(function(){if(H.asleep())return;H.quietly(function(){if(H.name==='almanac'&&!H.asleep())draw()});settle()},60000)},
    stop:function(){clearInterval(timer);clearTimeout(waking);clearTimeout(strips);if(land)land.a.width=land.b.width=0;land=null},
    focus:function(){grid.climb();rows()},
    turns:function(){return false},
    rest:function(on){var c=H.stage().classList;c.toggle('waking',!on);clearTimeout(waking);if(!on)waking=setTimeout(function(){c.remove('waking')},640);rows('arrive')},
    settled:function(){rows('arrive')},awake:draw,resize:function(){if(ground)draw()},weather:function(){Sky.stand(Weather.place());draw()},
    layout:function(){draw();rows()}
  };
})();
