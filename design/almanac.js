// Almanac. One sentence for these few days, and the year as a hill of light: high at midsummer, low at midwinter.
// Today is the warm point resting on it, always in the same place, so the hill itself moves by through the year.
(function(){
  'use strict';
  var HERE=1376,H=window.Home,D=Math.PI/180,DAY=86400000,opt={mark:80,height:134,gap:32,raise:0,ahead:0,tone:'season'},ground,point,line,under,grid,timer,waking,drawn='';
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
    return{noon:noon,half:h}}
  var TYPE={'Hanken Grotesk':['"Hanken Grotesk",sans-serif',300,'-.028em','29px','29px'],'Geist':['Geist,sans-serif',300,'-.035em','28px','28px'],'Instrument Serif':['"Instrument Serif",serif',400,'-.012em','36px','35px'],'Newsreader':['Newsreader,serif',300,'-.018em','32px','31px']};
  // Broken into lines of near equal length, so no word is ever left alone.
  function balance(){line.style.width='';var tall=line.offsetHeight,lo=420,hi=line.offsetWidth;if(tall<parseFloat(getComputedStyle(line).fontSize)*1.600)return;while(hi-lo>10){var mid=(lo+hi)/2;line.style.width=mid+'px';if(line.offsetHeight>tall||line.scrollWidth>mid+3)lo=mid;else hi=mid}line.style.width=Math.ceil(hi)+'px'}
  function now(){return Date.now()+opt.ahead*DAY}
  function nth(d){return Math.floor((Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-Date.UTC(d.getUTCFullYear(),0,1))/DAY)}
  // The next edge of the day: sunrise until the sun is up, sunset until it is down, then tomorrow's sunrise.
  function next(ms){var e=Sky.edges(ms);function at(w,x){var d=Sky.local(x);return w+' at '+(d.getUTCHours()%12||12)+':'+('0'+d.getUTCMinutes()).slice(-2)}
    if(e.rise&&ms<e.rise)return at('Sunrise',e.rise);if(e.set&&ms<e.set)return at('Sunset',e.set);var f=Sky.edges(ms+DAY);
    return f.rise?at('Sunrise',f.rise):sun(ms).half>6?'The sun stays up today':'The sun stays down today'}
  // How it speaks is one choice, kept for the whole Home.
  var KEY='gallery-home-voice',NAMES=['field notes'].concat(Object.keys(VOICES)),voice=NAMES[0];try{var had=localStorage.getItem(KEY);if(NAMES.indexOf(had)>=0)voice=had}catch(e){}
  function speak(v){if(NAMES.indexOf(v)<0)return;voice=v;try{localStorage.setItem(KEY,v)}catch(e){}if(H.name==='almanac'&&line&&line.isConnected)draw()}
  function season(d,ms){var here=Sky.here(),n=(nth(d)+(here.lat<0?183:0))%366,third=Math.min(35,Math.floor(n/(366/36))),far=Math.abs(here.lat);if(VOICES[voice])return VOICES[voice][third];
    if(far<23.5)return WARM[third%12];if(Town.apart(here,{lat:37.9,lon:-122.1})>300&&far>32&&far<60)return ELSEWHERE[third];if(Town.apart(here,{lat:37.9,lon:-122.1})<=300)return SEASONS[Math.min(71,Math.floor(nth(d)/(366/72)))];
    var h=sun(ms).half*2,s=sun(ms).half-sun(ms-DAY).half,t=Math.abs(s)*7200;return t<20?(h>12?'The light holds at its longest':'The dark holds at its deepest'):s>0?'The days are opening':'The days are drawing in'}
  function height(ms){return 756-Math.max(-3.8,Math.min(3.8,sun(ms).half*2-12))*17}
  function draw(){
    var ms=now(),d=Sky.local(ms),said=season(d,ms),then=next(ms);if(line.textContent!==said){line.textContent=said;balance()}if(under.textContent!==then)under.textContent=then;
    var fine=(window.devicePixelRatio||1)*(H.scale||1),key=[nth(d),Sky.here().name,opt.tone,H.bleed.x,H.bleed.y,fine.toFixed(2)].join();if(key===drawn)return;drawn=key;
    var y=height(ms);light(-H.bleed.x-30,-H.bleed.y-90,1980+2*H.bleed.x,1260+2*H.bleed.y,opt.tone==='black'?[[0,0,0],[40,40,44],[10,10,12]]:TONES[d.getUTCMonth()],y,Math.min(2,Math.max(1,fine)));point.style.top=y.toFixed(1)+'px'}
  /* The sky and the hill are each worked out small, because they are smooth, and then laid down at the screen's own
     pixels with a true edge between them. The grain comes last, pixel for pixel, so nothing bands and nothing is coarse. */
  function light(L,T,W,G,t,y,fine){
    var w=560,h=Math.round(w*G/W),k=W/w,black=opt.tone==='black',warm=[255,176,104],edge=[],i;for(i=0;i<w;i++)edge.push(height(now()+(L+(i+.5)*k-HERE)/1920*365.25*DAY));
    function sheet(a,b){var c=document.createElement('canvas');c.width=a;c.height=b;return c}
    function field(sky){var c=sheet(w,h),x=c.getContext('2d'),im=x.createImageData(w,h),d=im.data,n=0,i,j,b;
      for(j=0;j<h;j++){var Y=T+(j+.5)*k;for(i=0;i<w;i++,n+=4){var X=L+(i+.5)*k-HERE,up=edge[i]-Y,a,q;d[n+3]=255;if(sky?up<-4*k:up>4*k)continue;
        if(sky){up=Math.max(0,up);q=Math.max(0,1-up/620);q=q*q*(3-2*q)*.62*(black?.35:1);var s=Math.sqrt(X*X*.42+(Y-y)*(Y-y)*1.150);a=(.62*Math.exp(-s/95)+.3*Math.exp(-s*s/92000)+.07*Math.exp(-s*s/420000))*.72;for(b=0;b<3;b++){var v=t[0][b]+(t[1][b]-t[0][b])*q;d[n+b]=v+(warm[b]-v)*a+Math.random()-.5}}
        else{up=Math.min(0,up);q=1-.45*Math.min(1,-up/420);a=.34*Math.exp(up/34)*Math.exp(-X*X/130000)+.05*Math.exp(up/160)*Math.exp(-X*X/300000);for(b=0;b<3;b++){var u=t[2][b]*q*(black?.55:1);d[n+b]=u+(warm[b]-u)*a+Math.random()-.5}}}}
      x.putImageData(im,0,0);return c}
    var c=sheet(Math.round(W*fine),Math.round(G*fine)),x=c.getContext('2d',{alpha:false}),z=c.width/W,p=[];x.setTransform(z,0,0,z,-L*z,-T*z);x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';
    for(i=-12;i<=W+12;i+=6)p.push([L+i,height(now()+(L+i-HERE)/1920*365.25*DAY)]);
    x.drawImage(field(true),L,T,W,G);x.save();x.beginPath();x.moveTo(L-12,T+G+9);p.forEach(function(q){x.lineTo(q[0],q[1])});x.lineTo(L+W+12,T+G+9);x.clip();x.drawImage(field(false),L,T,W,G);x.restore();
    // The line swells toward today and thins away on both sides, as one shape, so its weight changes without a step.
    function half(X){return .6+1.700*Math.exp(-X*X/52000)}
    var g=x.createRadialGradient(HERE,y,0,HERE,y,1200);[[0,'255,230,196',.98],[.16,'255,220,180',.72],[.4,'244,224,200',.3],[1,'233,228,220',.12]].forEach(function(s){g.addColorStop(s[0],'rgba('+s[1]+','+s[2]+')')});x.fillStyle=g;x.beginPath();
    p.forEach(function(q,n){x[n?'lineTo':'moveTo'](q[0],q[1]-half(q[0]-HERE))});p.slice().reverse().forEach(function(q){x.lineTo(q[0],q[1]+half(q[0]-HERE))});x.closePath();x.fill();
    var grain=sheet(256,256),gx=grain.getContext('2d'),im=gx.createImageData(256,256);for(i=0;i<im.data.length;i+=4){im.data[i]=im.data[i+1]=im.data[i+2]=Math.floor((Math.random()+Math.random())*2.200);im.data[i+3]=255}gx.putImageData(im,0,0);
    x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='lighter';x.fillStyle=x.createPattern(grain,'repeat');x.fillRect(0,0,c.width,c.height);
    Motion.dissolve(ground,c,ground.firstChild?900:1)}
  /* The words stay between the clock and the hill, and the hill halfway between them and the first row of apps. As the apps climb they climb
     too, half as far, until there is no longer room for them. At rest the whole scene comes down toward the middle of
     the screen: straight down, on the same movement as the apps, and shifts a little every few minutes. */
  function settle(how){var y=H.resting?44+(how==='arrive'?0:[0,9,-9,4][Math.floor(Date.now()/180000)%4]):0,r=H.resting?0:H.row(),pitch=opt.height+opt.gap,space=1080-84-opt.raise-opt.height-124,left=space-r*pitch,p=H.stage().querySelector('.page'),need=line.offsetHeight+110;
    how=how||(H.resting?'drift':'page');p.style.height=space-56+'px';Motion.to(p,y-(left<need?Math.max(0,r-1):r)*pitch/2,how,'y');[point,ground,H.stage().querySelector('.when')].forEach(function(e,i){Motion.to(e,i<2||!H.resting?y:y-44,how,'y')});H.stage().classList.toggle('full',left<need)}
  function rows(how){settle(how);var r=H.resting?0:H.row(),c=H.stage().classList;c.toggle('up',r>0);c.toggle('up3',r>3)}
  function o(n){return function(v){opt[n]=v}}

  H.directions.almanac={
    name:'Almanac',voices:function(){return{names:NAMES,now:voice,speak:speak}},grow:1.08,idle:20,
    dials:{
     'Today':[['voice',function(){return voice},NAMES,speak],['type','Instrument Serif',Object.keys(TYPE),function(x){var t=TYPE[x];H.css('voice',t[0]);H.css('weight',t[1]);H.css('track',t[2]);H.css('small',t[3]);H.css('under',t[4])}],['words',108,48,140,2,'sentence','px'],['tone','season',['season','black'],o('tone')],['days ahead',0,0,365,1,o('ahead')],['place',function(){return Weather.place().name},PLACES.map(function(p){return p.name}),function(n){Weather.stand(n);Sky.stand(Weather.place())}]],
     'Apps':[['raise',0,0,200,2,o('raise')],['height',134,100,200,1,o('height')],['gap',32,8,72,1,o('gap')],['corners',20,0,80,1,'radius','px'],['mark size',80,50,110,1,o('mark')]]},
    start:function(){
      drawn='';Sky.stand(Weather.place());ground=H.el('ground fill');point=H.el('point');H.el('when',H.time);var tools=H.el('tools'),page=H.el('page','<h1 class="line"></h1><p></p>');line=page.firstChild;under=page.lastChild;
      var top=null;['Inputs','Settings'].forEach(function(n){var b=document.createElement('button');b.setAttribute('aria-label',n);b.innerHTML=H.icon(n,32);tools.appendChild(b);var i=H.add(b,{grow:1.1});top=top||i});H.playingLine(tools,top);
      grid=H.grid({columns:5,left:96,width:1728,climbs:true,top:function(){return 1080-84-opt.raise-opt.height},height:function(){return opt.height},gap:function(){return opt.gap},
        face:function(a){return'<span>'+mark(a,opt.mark,'#f3ede2')+'</span><span class="lit">'+mark(a,opt.mark,'#16181c')+'</span>'}});
      if(document.fonts)document.fonts.load('400 108px "Instrument Serif"').then(function(){if(H.name==='almanac')balance()});
      // At rest everything shifts by a few pixels now and then, so nothing stays still on an OLED for long.
      timer=setInterval(function(){if(H.asleep())return;draw();settle()},60000)},
    stop:function(){clearInterval(timer);clearTimeout(waking)},
    focus:function(){grid.climb();rows()},
    turns:function(){return false},
    rest:function(on){var c=H.stage().classList;c.toggle('waking',!on);clearTimeout(waking);if(!on)waking=setTimeout(function(){c.remove('waking')},640);rows('arrive')},
    settled:function(){rows('arrive')},awake:draw,resize:function(){if(ground)draw()},weather:function(){Sky.stand(Weather.place());draw()},
    layout:function(){draw();rows()}
  };
})();
