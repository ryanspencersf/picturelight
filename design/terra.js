/* Terra. Luna's companion: Earth, always hung the same way, so that the person's own part of the world faces us and their town is one light on it.
   Both sides of it are painted beforehand at the television's own pixels (tools/earth.py): by day, and by night with the cities lit. All that is
   done here, every few minutes, is to lay the one over the other by where the Sun really is.
   Beside the apps the globe hangs at the left. Left alone, it is seen from orbit: its edge across the sky, stars over it, and home near the middle. */
(function(){
  'use strict';
  var H=window.Home,opt={mark:66,height:140,pitch:172},TOP=190,D=Math.PI/180,grid,globe,near,outside,timer,awayTimer;
  // The same figures as in tools/earth.py: latitude it is seen from, radius and middle of the globe, the part of it that is seen, points to a pixel.
  var SIDE={at:'',from:24,R:725,CX:340,CY:540,X0:-8,Y0:-8,W:1088,H:1096,K:2},ORBIT={at:'-orbit',from:-8,R:1330,CX:960,CY:1560,X0:-8,Y0:-8,W:1936,H:1096,K:1.5,sky:1},STRIPS=4,FINE=8,far,sky;
  // The ways it can hang, by the longitude in the middle. More can be painted for other parts of the world.
  var SIDES=[['120w',-120]];
  function side(){var h=Sky.here().lon;function off(s){return Math.abs((s[1]-h+540)%360-180)}return SIDES.slice().sort(function(a,b){return off(a)-off(b)})[0]}
  function smooth(a,b,v){v=Math.max(0,Math.min(1,(v-a)/(b-a)));return v*v*(3-2*v)}
  // Where the Sun is, seen from here: right, up and toward us.
  function sun(ms,lon,from){var jd=ms/86400000+2440587.5-2451545,g=(357.529+.98560028*jd)*D,L=280.459+.98564736*jd,l=(L+1.915*Math.sin(g)+.02*Math.sin(2*g))*D,e=23.439*D,dec=Math.asin(Math.sin(e)*Math.sin(l)),ra=Math.atan2(Math.cos(e)*Math.sin(l),Math.cos(l))/D,
    under=((ra-280.46061837-360.98564736629*jd)%360+540)%360-180,h=(under-lon)*D,t=from*D,x=Math.cos(dec)*Math.sin(h),y=Math.sin(dec),z=Math.cos(dec)*Math.cos(h);return[x,y*Math.cos(t)-z*Math.sin(t),y*Math.sin(t)+z*Math.cos(t)]}
  function town(lon,from){var h=Sky.here(),la=h.lat*D,lo=(h.lon-lon)*D,t=from*D,X=Math.cos(la)*Math.sin(lo),Y=Math.sin(la),Z=Math.cos(la)*Math.cos(lo);return[X,Y*Math.cos(t)-Z*Math.sin(t),Y*Math.sin(t)+Z*Math.cos(t)]}
  function sheet(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c}
  /* How much of the day and of the night shows at each place, and what the air adds. All of it is soft, so it is worked out on small sheets, one
     point for eight, and a little noise keeps it from showing steps in the dark. */
  function shine(s,v){var w=v.W/FINE,h=v.H/FINE,R=v.R,CX=v.CX,CY=v.CY,X0=v.X0,Y0=v.Y0,out=[sheet(w,h),sheet(w,h),sheet(w,h)],x=out.map(function(c){return c.getContext('2d')}),im=x.map(function(c){return c.createImageData(w,h)}),n=0,i,j,k;
    for(j=0;j<h;j++)for(i=0;i<w;i++,n+=4){var px=((i+.5)*FINE+X0-CX)/R,py=-((j+.5)*FINE+Y0-CY)/R,r=Math.sqrt(px*px+py*py),f=r>.999?.999/r:1,qx=px*f,qy=py*f,qz=Math.sqrt(Math.max(0,1-qx*qx-qy*qy)),mu=qx*s[0]+qy*s[1]+qz*s[2],
        lit=Math.pow(smooth(-.04,.52,mu),.8),low=smooth(.36,.02,mu),gold=Math.exp(-Math.pow((mu-.07)/.06,2)),rose=Math.exp(-Math.pow((mu+.005)/.045,2)),dark=smooth(.05,-.13,mu),noise=Math.random()-.5,
        day=[lit*1.04+gold*.20+rose*.11,lit*(1.04-.20*low)+gold*.115+rose*.045,lit*(1.04-.36*low)+gold*.06+rose*.055],rim=Math.pow(1-qz,2.8)*smooth(-.14,.34,mu)*(r>1?Math.exp(-(r-1)*55):1),air=[rim*.10,rim*.24,rim*.50];
      for(k=0;k<3;k++){im[0].data[n+k]=Math.min(1,day[k])*255+noise;im[1].data[n+k]=dark*255+noise;im[2].data[n+k]=air[k]*255+noise}im[0].data[n+3]=im[1].data[n+3]=im[2].data[n+3]=255}
    x.forEach(function(c,i){c.putImageData(im[i],0,0)});return out}
  function picture(src){return new Promise(function(ok,no){var i=new Image();i.onload=function(){(i.decode?i.decode():Promise.resolve()).then(function(){ok(i)},function(){ok(i)})};i.onerror=no;i.src=src})}
  /* The weather. The hour that is shown, and which hours of cloud lie on either side of it. */
  var last=null,ROLL=75000,AGAIN=720000,MOVING=1; // in motion it is drawn with fewer points, which nobody can see, and at rest with all of them
  function key(t,w){return t+'/'+(w||Air.W)}
  function light(g,ms){return sun(ms,side()[1],g.v.from)}
  // The globe beside the apps is drawn once, with the newest clouds, and kept as a picture. The clouds come in softly if they were not there yet.
  function lay(g,then){var mine=++g.busy;function gone(){return mine!==g.busy||!g.canvas.width||H.name!=='terra'||far}
    Air.load(g.v,'art/terra/'+side()[0]+g.v.at+'/',STRIPS).then(function(){if(gone()){if(mine===g.busy)g.drawn=0;return}var x=g.canvas.getContext('2d',{alpha:false}),ms=Date.now();
      function print(much){if(gone()||!Air.paint(g.v,light(g,ms),last===null?null:key(last),null,0,much))return false;x.drawImage(Air.canvas,0,0);return true}
      // Whoever draws it first also shows it: the weather may ask for it again before the first asking is done.
      if(!g.up){print(0);g.up=true;show(g);if(then)then()}
      return Air.newest().catch(function(){return 0}).then(function(t){last=t;return Air.cover(t,Air.W)}).then(function(){if(gone())return;var n=0;if(g.clouded){print(1);Air.end();return}(function more(){if(!print(Math.min(1,++n/24)))return;if(n<24)return requestAnimationFrame(more);g.clouded=true;Air.end()})()},function(){print(0);Air.end()})}).catch(function(){g.drawn=0})}
  /* From orbit. First as it is now. Then, once the last day of clouds has come, that day passes in a little over a minute: the clouds move, night crosses,
     cities light up and go out, and it comes to rest at this moment, with the clouds as fine as they can be had. A while later it does so again. */
  function orbit(g,then){var mine=++g.busy;function gone(){return mine!==g.busy||H.name!=='terra'||g!==far||H.asleep()}
    var fine=null,again;
    function show(ms,a,b,f,points){if(gone())return false;Air.paint(g.v,light(g,ms),a,b,f,1,points);return true}
    function still(){if(!gone()&&!g.rolling)show(Date.now(),fine||(last===null?null:key(last)),null,0),spotAt(g,Date.now())}
    g.still=still;g.stop=function(){clearTimeout(again)};g.begin=function(){clearTimeout(again);again=setTimeout(week,2500)};
    function sharpen(){if(!last)return Promise.resolve();return Air.cover(last,Air.FINE).then(function(){if(gone())return;var from=performance.now(),a=key(last),b=key(last,Air.FINE);(function on(now){var f=Math.max(0,Math.min(1,(performance.now()-from)/1800));if(!show(Date.now(),a,b,f))return;if(f<1)return requestAnimationFrame(on);fine=b;Air.clear([b])})()},function(){})}
    function roll(hours){if(gone()||!H.resting||hours.length<6)return sharpen();g.rolling=true;var H1=Air.HOUR,now=Date.now(),from=0,frame=0,begin=now-24*H1,at=-1,first,was;fine=null;
      function near(t){var i=0;while(i<hours.length-2&&hours[i+1]<=t)i++;return i}
      first=near(begin);was=[key(last),key(last),0];Promise.all([last].concat(hours.slice(first,first+3)).map(function(t){return Air.cover(t,Air.W)})).then(function(){from=performance.now();(function on(){if(gone()||!H.resting){g.rolling=false;return}var s=performance.now()-from;if(frame++%2)return requestAnimationFrame(on);
        // A moment to change to yesterday's clouds; the light was the same then.
        if(s<3000){show(now,key(last),key(hours[first]),smooth(0,1,s/3000),MOVING);return requestAnimationFrame(on)}
        var p=Math.min(1,(s-3000)/ROLL),e=p<.08?p*p/.16/.92:p>.92?1-(1-p)*(1-p)/.16/.92:(p-.04)/.92,t=begin+e*24*H1,i=near(t),a=hours[i],b=hours[i+1],f=Math.max(0,Math.min(1,(t-a)/(b-a)));
        if(i!==at){at=i;[i+2,i+3].forEach(function(n){if(hours[n])Air.cover(hours[n],Air.W).catch(function(){})});}
        // If an hour is late, the clouds wait for it and the light goes on. Nothing is let go before what follows it is there.
        if(Air.has(key(a))&&Air.has(key(b))){was=[key(a),key(b),smooth(.1,.9,f)];if(was.at!==i){was.at=i;Air.clear([i,i+1,i+2,i+3].map(function(n){return hours[n]?key(hours[n]):''}))}}
        show(t,was[0],was[1],was[2],MOVING);if(frame%10===0)spotAt(g,t);if(p<1)return requestAnimationFrame(on);
        g.rolling=false;spotAt(g,Date.now());sharpen();again=setTimeout(week,AGAIN)})()},function(){g.rolling=false;sharpen()})}
    function week(){if(gone()||!H.resting)return;Air.newest().then(function(t){last=t;return Air.day(t)}).then(function(l){if(!gone())roll(l)},function(){sharpen()})}
    Air.load(g.v,'art/terra/'+side()[0]+g.v.at+'/',STRIPS).then(function(){if(gone())return;
      (last===null?Promise.resolve():Air.cover(last,Air.W).catch(function(){})).then(function(){if(gone())return;still();g.up=true;if(then)then();else if(H.resting)g.begin()})}).catch(function(){g.drawn=0})}
  function spotAt(g,ms){var up=Sky.moment(ms).sun.alt,by=Math.max(0,Math.min(1,(up+8)/12)),i=g.spot;i.firstChild.style.opacity=by;i.children[1].style.opacity=1-by*.35}
  /* A view of the globe: a canvas, and the person's town as one light on it. One strip is painted at a time, each let go before the next is opened,
     so there is never more than a quarter of either picture in memory; and once the first is up, only while the remote is quiet. */
  function hang(v,into){var el=document.createElement('div'),c=v.sky&&Air.start()?Air.canvas:sheet(v.W*v.K,v.H*v.K),spot=document.createElement('div');el.className='view';el.style.opacity=0;c.style.cssText='left:'+v.X0+'px;top:'+v.Y0+'px;width:'+v.W+'px;height:'+v.H+'px';el.appendChild(c);
    spot.className='spot';spot.innerHTML='<i></i><i></i><b></b>';el.appendChild(spot);into.appendChild(el);return{v:v,el:el,canvas:c,spot:spot,busy:0,drawn:0,up:false}}
  function drop(g){if(!g)return;g.busy++;if(g.stop)g.stop();if(g.canvas===Air.canvas)Air.end();else g.canvas.width=g.canvas.height=0;g.el.remove()}
  function draw(g,now,then){if(!g||!g.canvas.width||H.name!=='terra')return;var ms=Date.now(),v=g.v;if(!now&&Math.abs(ms-g.drawn)<220000)return;g.drawn=ms;point(g,ms);if(Air.start())return v===ORBIT?g.up&&!now?g.still():orbit(g,then):far?void(g.drawn=0):lay(g,then);var mine=++g.busy,at=side(),l=shine(sun(ms,at[1],v.from),v),x=g.canvas.getContext('2d',{alpha:v===ORBIT}),w=v.W*v.K,tall=v.H*v.K,h=tall/STRIPS,n=0;
    function soft(c,i,y){c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(l[i],0,y,w,tall)}
    // Only Earth and its air are kept, not the black around them, or that would slide over the other globe while the two change places.
    function cut(){if(v!==ORBIT)return;var X=(v.CX-v.X0)*v.K,Y=(v.CY-v.Y0)*v.K,q=x.createRadialGradient(X,Y,v.R*v.K*1.004,X,Y,v.R*v.K*1.09);q.addColorStop(0,'#000');q.addColorStop(1,'rgba(0,0,0,0)');x.save();x.globalCompositeOperation='destination-in';x.fillStyle=q;x.fillRect(0,0,w,tall);x.restore()}
    (function next(){if(mine!==g.busy||!g.canvas.width)return;if(H.asleep()){g.drawn=0;return}var path='art/terra/'+at[0]+v.at+'/';Promise.all([picture(path+'day-'+n+'.jpg'),picture(path+'night-'+n+'.jpg')]).then(function(p){if(mine!==g.busy||!g.canvas.width)return;
      var c=sheet(w,h),d=c.getContext('2d'),y=n*h;d.drawImage(p[0],0,0);d.globalCompositeOperation='multiply';soft(d,0,-y);
      x.save();x.beginPath();x.rect(0,y,w,h);x.clip();x.drawImage(p[1],0,y);x.globalCompositeOperation='multiply';soft(x,1,0);x.globalCompositeOperation='lighter';x.drawImage(c,0,y);soft(x,2,0);x.restore();c.width=c.height=0;
      if(++n<STRIPS)return g.up?setTimeout(function(){H.quietly(next)},60):next();cut();l.forEach(function(c){c.width=c.height=0});g.up=true;if(then)then()},function(){g.drawn=0})})();}
  function point(g,ms){var v=g.v,t=town(side()[1],v.from),i=g.spot;i.style.transform='translate('+(v.CX+t[0]*v.R).toFixed(1)+'px,'+(v.CY-t[1]*v.R).toFixed(1)+'px)';i.style.opacity=Math.max(0,Math.min(1,(t[2]-.08)*8));
    // By day it needs a little dark around it, and by night it shines.
    spotAt(g,ms)}
  function show(g){if(g)g.el.style.opacity=1}
  /* Left alone. The view from orbit is painted a little before it is wanted. The globe beside the apps swings away to the left, and as it goes the edge
     of Earth rises from below under the stars, as if the person had moved and not the picture. Then it moves on for as long as nobody touches anything:
     a few pixels a minute, in steps too small to see. Picking up the remote brings the globe back at once. */
  var moving=null;
  function ready(){if(far||!globe)return;sky=H.el('orbit');far=hang(ORBIT,sky);sky.appendChild(Common.stars(ORBIT.CX,ORBIT.CY,ORBIT.R));draw(far,true,function(){if(!far)return;show(far);/* so the TV has it at hand before it moves */sky.classList.add('ready');if(H.resting)away()})}
  function away(){if(!far){ready();return}if(!far.up)return;clearTimeout(awayTimer);show(far);sky.offsetWidth;sky.classList.add('on');globe.classList.add('away');if(far.begin)far.begin();if(!moving&&sky.animate)moving=Motion.slowly(sky,[{transform:'scale(1.045) translateY(16px)'},{transform:'scale(1) translateY(0)'}],{duration:180000,direction:'alternate',easing:'ease-in-out'})}
  function home(){if(globe)globe.classList.remove('away');if(!sky)return;sky.classList.remove('on');clearTimeout(awayTimer);awayTimer=setTimeout(function(){if(moving)moving.cancel();moving=null;drop(far);far=null;if(sky)sky.remove();sky=null;draw(near)},900)}
  function say(){var t=Common.outside();if(outside.textContent!==t)outside.textContent=t}
  function most(){return Math.max(0,(grid?Math.ceil(grid.cells.length/3):0)*opt.pitch-(1080-TOP)+34)}
  function shift(){return Math.min(most(),Math.max(0,H.row()-1)*opt.pitch)}
  function place(how){if(!grid)return;var s=shift(),c=H.stage().classList;Motion.to(grid.el,-s+(H.resting?44:0),how||'page','y');c.toggle('gone-up',s>0);c.toggle('at-end',s>=most());Common.still(globe,how)}
  H.directions.terra={name:'Terra',grow:1.22,idle:20,
    dials:{'Apps':[['others',.56,.3,1,.02,'others'],['row height',172,150,240,2,function(x){opt.pitch=x}],['mark size',66,44,90,1,function(x){opt.mark=x}]]},
    start:function(){far=sky=null;moving=null;Sky.stand(Weather.place());globe=H.el('globe');near=hang(SIDE,globe);draw(near,true,function(){show(near)});
      grid=Common.grid(H,{columns:3,left:1108,width:720,top:function(){return TOP},height:function(){return opt.height},gap:function(){return opt.pitch-opt.height},face:function(a){return'<span>'+Common.mark(a,opt.mark,'#f4f4f5')+'</span>'}});
      H.el('edge head');H.el('edge foot');outside=H.el('when','<span class="clock"></span><span class="outside"></span>').lastChild;Common.tools(H,'across');say();timer=setInterval(function(){if(H.asleep())return;draw(H.resting&&far?far:near);say();Common.still(globe,'drift')},60000)},
    stop:function(){clearInterval(timer);clearTimeout(awayTimer);if(moving)moving.cancel();moving=null;grid=null;drop(near);drop(far);near=far=null;sky=null;globe=null},
    lift:function(){return-shift()},focus:function(){place('page')},soon:ready,rest:function(on){place('arrive');if(on)away();else{home();draw(near)}},settled:function(){place()},awake:function(){draw(near);say()},asleep:function(){home()},weather:function(){Sky.stand(Weather.place());draw(near,true);if(far)draw(far,true);say()},layout:function(){place()}};
})();
