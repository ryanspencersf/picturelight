// Paints one moment of Sky as a single still picture: light, cloud, stars, moon, hills, town.
var SkyPaint=(function(){
  'use strict';
  var D=Math.PI/180;
  function hex(h){return[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]}
  // Mixed in linear light, so dusk passes through rose instead of mud.
  function mix(a,b,t){t=Math.max(0,Math.min(1,t));return a.map(function(x,i){return Math.pow(Math.pow(x/255,2.2)*(1-t)+Math.pow(b[i]/255,2.2)*t,1/2.2)*255})}
  function css(c,a){return'rgba('+Math.round(c[0])+','+Math.round(c[1])+','+Math.round(c[2])+','+(a===undefined?1:a)+')'}
  function ease(a,b,x){x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
  function rand(n){var v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)}
  // Sun altitude, then the sky from high up down to the horizon.
  var LIGHT=[[-18,'#04060d','#070c18','#0c1424','#131c2e'],[-11,'#070c1c','#0f1932','#1f2947','#3a3a58'],[-6,'#101d3e','#28355f','#5f5276','#c07a62'],[-2,'#21396a','#56628e','#b98a8e','#f2a262'],[2,'#33598c','#7f93b3','#dcb7a2','#ffc98a'],[8,'#3a6ea8','#7fa8cc','#c6d3d6','#f3e2c4'],[20,'#2f6cb0','#639dd2','#a5cbe4','#dce9ea'],[45,'#2563ab','#5595d2','#97c3e4','#d2e5ee']].map(function(l){return[l[0]].concat(l.slice(1).map(hex))});
  function light(alt){for(var i=0;i<LIGHT.length-1&&alt>LIGHT[i+1][0];i++);var a=LIGHT[i],b=LIGHT[Math.min(i+1,LIGHT.length-1)],t=b===a?0:(alt-a[0])/(b[0]-a[0]);return[1,2,3,4].map(function(k){return mix(a[k],b[k],t)})}

  /* Cloud: soft noise that joins up left to right, in detail fine enough for a 4K screen. Worked out a row at a time, once for each cover.
     Each of the eight sizes of detail is a grid of values: its rows are drawn out to the full width once, and every row of the picture
     is then only a blend of two of them. */
  // Each is five megabytes, so only the last two are kept.
  var clouds={},kept=[];
  function cloud(cover){var key=Math.round(cover*10);kept=kept.filter(function(k){return k!==key}).concat(key);while(kept.length>2){var old=clouds[kept.shift()];if(old)old.width=old.height=0}Object.keys(clouds).forEach(function(k){if(kept.indexOf(+k)<0)delete clouds[k]});if(clouds[key])return clouds[key];
    var W=2048,H=640,c=document.createElement('canvas'),sum=new Float32Array(W),sizes=[],amp=.5,per=5,i,j,o,p=3;c.width=W;c.height=H;var x=c.getContext('2d'),im=x.createImageData(W,H),d=im.data;d.fill(255);
    for(o=0;o<8;o++){sizes.push({amp:amp,per:per,tall:per*(o<3?.9:.55)/H,seed:o*917,was:-1,a:new Float32Array(W),b:new Float32Array(W)});amp*=o<3?.5:.6;per*=2}
    function across(z,iy,to){var v=[],i=0,n;for(n=0;n<=z.per;n++)v.push(rand(n%z.per*13.7+iy*71.3+z.seed));for(;i<W;i++){var u=i/W*z.per;n=u|0;u-=n;to[i]=(v[n]+(v[n+1]-v[n])*u*u*(3-2*u))*z.amp}}
    function add(a,b,g){for(var i=0;i<W;i++)sum[i]+=a[i]+(b[i]-a[i])*g}
    var lo=.64-cover*.41,span=.2+cover*.1;for(j=0;j<H;j++){var edge=255*(1-ease(.72,1,j/H));sum.fill(0);
      for(o=0;o<8;o++){var z=sizes[o],v=j*z.tall,iy=Math.floor(v),g=v-iy;if(iy!==z.was){var t=z.a;if(iy===z.was+1&&j){z.a=z.b;z.b=t}else across(z,iy,z.a);across(z,iy+1,z.b);z.was=iy}add(z.a,z.b,g*g*(3-2*g))}
      for(i=0;i<W;i++,p+=4){var s=(sum[i]/.985-lo)/span;s=s<0?0:s>1?1:s;d[p]=s*s*(3-2*s)*edge}}
    x.putImageData(im,0,0);return clouds[key]=c}
  // The same sheet twice over, side by side, so it can slide by without a join.
  function doubled(tile){var c=document.createElement('canvas');c.width=tile.width*2;c.height=tile.height;var x=c.getContext('2d');x.drawImage(tile,0,0);x.drawImage(tile,tile.width,0);tile.width=tile.height=0;return c}
  function tinted(src,top,low){var c=document.createElement('canvas');c.width=src.width;c.height=src.height;var x=c.getContext('2d');x.drawImage(src,0,0);x.globalCompositeOperation='source-in';var g=x.createLinearGradient(0,0,0,c.height);g.addColorStop(0,top);g.addColorStop(1,low);x.fillStyle=g;x.fillRect(0,0,c.width,c.height);return c}
  // Galactic to equatorial, from an earlier project of the author (js/milky.js).
  function galaxy(l,b){var dl=122.93192*D-l,sG=Math.sin(27.12825*D),cG=Math.cos(27.12825*D),sb=Math.sin(b),cb=Math.cos(b),dec=Math.asin(sb*sG+cb*cG*Math.cos(dl));return[((192.85948+Math.atan2(cb*Math.sin(dl),sb*cG-cb*sG*Math.cos(dl))/D)%360+360)%360,dec/D]}
  var grain;
  function noiseTile(x){if(!grain){grain=document.createElement('canvas');grain.width=grain.height=160;var g=grain.getContext('2d'),im=g.createImageData(160,160);for(var i=0;i<im.data.length;i+=4){var v=Math.random()*255;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=6}g.putImageData(im,0,0)}return x.createPattern(grain,'repeat')}

  /* o: moment, look (azimuth), cover 0-1, kind (clear, cloudy, fog, rain, snow), labels (none, brightest, all), stars (limit), bodies, hills,
     width, height and bleed in stage units, sharp (pixels per unit), only ('twinkle' for the few stars that shimmer, 'water' for
     glints alone, on a sheet of just the water, with seed), air (true: cloud or fog is handed back as o.drift, to be moved, instead of
     being painted), at (how far along the cloud has drifted, 0 to 1) */
  function paint(canvas,o){
    var W=o.width+2*o.bleed.x,H=o.height+2*o.bleed.y,q=o.sharp,m=o.moment,cut=o.only==='water'?o.bleed.y+Math.round(o.height*.77):0,x;canvas.width=W*q;canvas.height=(H-cut)*q;x=canvas.getContext('2d',{alpha:!!o.only});x.scale(q,q);x.translate(o.bleed.x,o.bleed.y-cut);
    var L=-o.bleed.x,T=-o.bleed.y,big=o.bodies||1,Yh=o.height*.77,dark=ease(-5,-12,m.sun.alt),S=o.width/2/(2*Math.tan((Sky.here().half||58+9*dark)*D/2));
    function spot(alt,az){var d=(((az-o.look+540)%360)-180)*D,c=Math.cos(alt*D)*Math.cos(d);if(c<-.4)return null;var k=2/(1+c);return[o.width/2+k*Math.cos(alt*D)*Math.sin(d)*S,Yh-k*Math.sin(alt*D)*S]}
    var sun=m.sun.alt,wet=o.kind==='rain'||o.kind==='snow',weight=o.weight||1,deck=wet?1:o.kind==='fog'?0:ease(.48,.7,o.cover),grey=Math.max(o.kind==='fog'?.8*weight:0,deck*.97),col=light(sun);
    if(grey&&!deck){var g0=mix(hex('#0b0e14'),hex('#9aa5ae'),ease(-10,12,sun)),g1=mix(hex('#161b24'),hex('#c9ced0'),ease(-9,14,sun));col=col.map(function(c,i){return mix(c,mix(g0,g1,i/3),grey)})}
    // A gray sky is a ceiling: dark overhead, lighter toward the horizon, and never open. Rain hangs lower and darker, snow is pale.
    if(deck){var CEILING={rain:['#5d6770','#75808a','#8f999f','#b1b8ba'],snow:['#949ca4','#a9b0b6','#bcc1c4','#d2d5d5'],cloudy:['#78838d','#919ba3','#aab2b6','#c6cbca']}[wet?o.kind:'cloudy'],low=[ '#0b0f16','#10151e','#171d27','#212834'],dusk=['#3a4252','#50566a','#6f6c7c','#978686'];
      col=col.map(function(c,i){var g=mix(mix(hex(low[i]),hex(dusk[i]),ease(-11,-2,sun)),hex(CEILING[i]),ease(-3,12,sun));return mix(c,g,deck*(1-.1*ease(-9,-2,sun)*(1-ease(2,9,sun))))})}
    var g,here=Sky.here(),night=ease(-5,-13,sun),clear=1-Math.min(1,grey*1.05),starry=night*clear*(1-o.cover*.35);
    if(o.only==='twinkle'){stars(function(i){return i%3===0&&i<420});return}
    // The light gathers round the sun, even just after it has gone.
    var sp=spot(Math.max(sun,-3),m.sun.az),glow=ease(-13,-1,sun)*(1-ease(14,40,sun)*.6)*(1-grey*(deck?.86:.75)),mp=m.moon.alt>-1&&spot(m.moon.alt,m.moon.az),moonlight=0;
    if(mp&&mp[0]>L-60&&mp[0]<L+W+60&&grey<.9)moonlight=m.moon.lit*(1-ease(-6,6,sun))*(1-grey);
    // The light running down open water, from the Sun or the Moon.
    function glitter(seed,k){[[sp,glow*.75,mix(hex('#ff9a5a'),hex('#fff0cc'),ease(0,18,sun))],[mp,moonlight*.4,hex('#eef0e6')]].forEach(function(q){if(!q[0]||q[1]<.02)return;for(var i=0;i<130;i++){var n=i+seed,yy=Math.pow(rand(n*3.3),1.500)*(o.height-Yh),ww=(8+yy*.32)*(.4+rand(n*9.1)),xx=q[0][0]+(rand(n*5.7)-.5)*(26+yy*1.150);x.fillStyle=css(q[2],k*q[1]*(.5-.36*yy/(o.height-Yh))*(.4+rand(n)*.6));x.beginPath();x.ellipse(xx,Yh+2+yy,ww,1.100+yy*.008,0,0,7);x.fill()}})}
    if(o.only==='water'){glitter(o.seed,1.300);for(var rp0=0;rp0<34;rp0++){var n0=rp0+o.seed,rw0=50+rand(n0*4.4)*200;x.fillStyle=css(col[3],.05+.07*rand(n0*6));x.fillRect(L+rand(n0*8.1)*W-rw0/2,Yh+3+Math.pow(rand(n0*2.7),1.600)*(o.height-Yh),rw0,1+rand(n0)*1.400)}
      // Nothing glints on the near shore.
      x.globalCompositeOperation='destination-out';x.fillStyle='#000';if(!Sky.here().open)[2,3].forEach(function(layer){x.beginPath();x.moveTo(L-9,H);for(var px=L-6;px<=L+W+6;px+=6)x.lineTo(px,Yh-Sky.ridge(layer,o.look+2*Math.atan((px-o.width/2)/S/2)/D)*o.hills*S*D);x.lineTo(L+W+9,H);x.closePath();x.fill()});return}

    // The light from high up down to the horizon, gathered round the Sun.
    function open(){
      g=x.createLinearGradient(0,Math.min(T,Yh-900),0,Yh);g.addColorStop(0,css(col[0]));g.addColorStop(.48,css(col[1]));g.addColorStop(.82,css(col[2]));g.addColorStop(1,css(col[3]));
      x.fillStyle=g;x.fillRect(L,T,W,H);
      if(sp&&glow>.01){var r=Math.min(1500,700+500*(1-ease(0,20,sun))),warm=mix(hex('#ff8a4a'),hex('#fff3d6'),ease(0,22,sun));g=x.createRadialGradient(sp[0],sp[1],0,sp[0],sp[1],r);g.addColorStop(0,css(warm,.75*glow));g.addColorStop(.25,css(warm,.3*glow));g.addColorStop(1,css(warm,0));x.fillStyle=g;x.fillRect(L,T,W,H)}}

    function stars(which){for(var i=0,n=STARS.length/3;i<n;i++){var mag=STARS[i*3+2]/100;if(mag>Math.min(o.stars,here.dim||9))break;if(which&&!which(i))continue;
        var p=m.at(STARS[i*3]/100,STARS[i*3+1]/100);if(p.alt<1)continue;var s=spot(p.alt,p.az);if(!s||s[0]<L-10||s[0]>L+W+10||s[1]<T-10)continue;
        var a=starry*ease(0,14,p.alt)*Math.min(1,.38+.2*(o.stars+.6-mag)),size=Math.max(.8,(3.5-.55*mag)*(.45+.55*Math.min(1,a*1.250))),tone=rand(i+3);if(a<.02)continue;
        var c=mag<3&&tone<.25?'255,222,190':tone>.7?'205,222,255':'250,248,242';
        if(mag<.4){var h=x.createRadialGradient(s[0],s[1],0,s[0],s[1],size*5);h.addColorStop(0,'rgba('+c+','+.34*a+')');h.addColorStop(1,'rgba('+c+',0)');x.fillStyle=h;x.fillRect(s[0]-size*5,s[1]-size*5,size*10,size*10)}
        x.fillStyle='rgba('+c+','+a+')';x.beginPath();x.arc(s[0],s[1],size,0,7);x.fill()}}
    // Low cloud gives a town its own light back after dark.
    function darkness(){
      if(deck>.02&&night>.02&&(here.dim||here.town!==0)){g=x.createRadialGradient(o.width*.62,Yh+260,0,o.width*.62,Yh+260,1250);var lamp=night*deck*(here.dim?.34:.2);g.addColorStop(0,'rgba(168,122,92,'+lamp+')');g.addColorStop(.5,'rgba(120,92,84,'+lamp*.4+')');g.addColorStop(1,'rgba(90,76,80,0)');x.fillStyle=g;x.fillRect(L,T,W,Yh-T)}
      if(starry>.02&&here.dim){g=x.createLinearGradient(0,Yh-430,0,Yh);g.addColorStop(0,'rgba(120,96,92,0)');g.addColorStop(1,'rgba(150,112,88,'+.3*starry+')');x.fillStyle=g;x.fillRect(L,Yh-430,W,432)}
      if(starry>.02){
        // The Milky Way, laid along the real galactic plane: a breath of light, brighter toward its centre.
        if(!here.dim)for(var gl=0;gl<360;gl+=4)for(var gb=-1;gb<2;gb++){var e=galaxy(gl*D,(gb*5+3*Math.sin(gl*.21))*D),gp=m.at(e[0],e[1]);if(gp.alt<4)continue;var gs=spot(gp.alt,gp.az);if(!gs||gs[0]<L-200||gs[0]>L+W+200)continue;
          var rich=.35+.65*Math.max(Math.exp(-Math.pow((((gl+180)%360)-180)/48,2)),.7*Math.exp(-Math.pow((gl-80)/30,2))),gr=150+60*rand(gl+gb*7),ga=.032*starry*rich*(gb?0.7:1)*ease(2,20,gp.alt);g=x.createRadialGradient(gs[0],gs[1],0,gs[0],gs[1],gr);g.addColorStop(0,'rgba(190,200,232,'+ga+')');g.addColorStop(1,'rgba(190,200,232,0)');x.fillStyle=g;x.fillRect(gs[0]-gr,gs[1]-gr,gr*2,gr*2)}
        stars()}}
    // Planets: steady points of their own color. Only the brightest one up is named.
    function planets(){
      var seen=ease(-3,-9,sun)*clear,COLOR={Venus:'255,250,232',Jupiter:'250,232,202',Mars:'238,134,84',Saturn:'240,222,172'},named=o.labels==='none';
      if(seen>.02)m.planets.forEach(function(p){if(p.alt<3)return;var s=spot(p.alt,p.az),c=COLOR[p.name],r=Math.max(2.8,4.1-p.mag*.42)*big;if(!s||s[0]<L||s[0]>L+W||s[1]<T)return;
        g=x.createRadialGradient(s[0],s[1],0,s[0],s[1],r*5);g.addColorStop(0,'rgba('+c+','+.4*seen+')');g.addColorStop(1,'rgba('+c+',0)');x.fillStyle=g;x.fillRect(s[0]-r*5,s[1]-r*5,r*10,r*10);x.fillStyle='rgba('+c+','+seen+')';x.beginPath();x.arc(s[0],s[1],r,0,7);x.fill();
        if(named)return;named=o.labels==='brightest';var ms=spot(m.moon.alt,m.moon.az),left=ms&&ms[0]>s[0]&&ms[0]-s[0]<190&&Math.abs(ms[1]-s[1])<70;x.font='400 22px Newsreader, Georgia, serif';x.textAlign=left?'right':'left';x.fillStyle='rgba(236,230,218,'+.7*seen+')';x.fillText(p.name,s[0]+(left?-1:1)*(r+13),s[1]+7)});}

    function moon(){
      if(mp&&mp[0]>L-60&&mp[0]<L+W+60&&grey<.9){var R=27*big,day=ease(-6,6,sun),va=(1-day*.55)*(1-grey),face=mix(hex('#f4efe2'),hex('#e9f1f7'),day);
        g=x.createRadialGradient(mp[0],mp[1],R*.8,mp[0],mp[1],R*11);g.addColorStop(0,css(face,.24*moonlight));g.addColorStop(.3,css(face,.06*moonlight));g.addColorStop(1,css(face,0));x.fillStyle=g;x.fillRect(mp[0]-R*11,mp[1]-R*11,R*22,R*22);
        var aim=spot(Math.max(-80,sun),m.sun.az),turn=aim?Math.atan2(aim[1]-mp[1],aim[0]-mp[0]):(m.moon.phase<180?Math.PI*.15:Math.PI*.85),b=Math.cos(m.moon.phase*D);
        x.save();x.translate(mp[0],mp[1]);x.rotate(turn);if(day<.5){x.fillStyle=css(mix(col[1],face,.05),.4*va);x.beginPath();x.arc(0,0,R,0,7);x.fill()}
        x.fillStyle=css(face,va);x.beginPath();x.arc(0,0,R,-Math.PI/2,Math.PI/2);x.ellipse(0,0,Math.abs(b)*R,R,0,Math.PI/2,-Math.PI/2,b>0);x.fill();
        // The dark seas, turned with the disc's own face rather than with the light.
        x.clip();x.rotate(-turn+.35);x.globalAlpha=.17*va;x.fillStyle='#3d4458';[[-.32,-.38,.36,.27],[.2,-.42,.24,.2],[.4,-.12,.25,.22],[-.52,.06,.3,.42],[.55,.12,.14,.2],[-.18,.42,.26,.17],[.1,.08,.16,.13]].forEach(function(q){for(var z=0;z<3;z++){x.beginPath();x.ellipse(q[0]*R,q[1]*R,q[2]*R*(1-.22*z),q[3]*R*(1-.22*z),.3,0,7);x.fill()}});x.restore()}}
    function sunlight(){
      var disc=spot(sun,m.sun.az);if(disc&&sun>-1.500&&grey<.7){var sr=26;g=x.createRadialGradient(disc[0],disc[1],0,disc[0],disc[1],sr*5);g.addColorStop(0,'rgba(255,246,222,'+.95*(1-grey)+')');g.addColorStop(.19,'rgba(255,240,206,'+.92*(1-grey)+')');g.addColorStop(.24,'rgba(255,222,170,'+.35*(1-grey)+')');g.addColorStop(1,'rgba(255,210,150,0)');x.fillStyle=g;x.fillRect(disc[0]-sr*5,disc[1]-sr*5,sr*10,sr*10)}}

    // Even a clear day has a breath of high cloud once it can be seen to move.
    function overhead(){
      var cover=o.cover,wisp=o.air&&cover<=.08&&sun>-4;if(wisp)cover=.3;
      if(cover>.08&&o.kind!=='fog'){var lit=mix(mix(col[3],hex('#ffffff'),.55*ease(-2,14,sun)),hex('#ffb48a'),glow*.45*(1-ease(4,16,sun))),low=mix(col[2],mix(col[0],hex('#5d6a78'),.5),wet?.7:.35),night0=mix(col[1],hex('#3a4358'),.35);
        if(sun<-7){lit=mix(night0,hex('#8a93a6'),.25*moonlight);low=col[2]}
        // Under a ceiling what shows is the darker belly of the cloud, softly, and it thins into the light along the horizon.
        if(deck>.02){var belly=mix(col[0],hex(sun<-7?'#05070b':'#39434e'),.5);lit=mix(lit,belly,deck);low=mix(low,mix(col[1],belly,.45),deck);cover=cover+(.52-cover)*deck}
        var tile=tinted(cloud(cover),css(lit),css(low)),wide=Math.max(2300,W),shift=o.at!==undefined?o.at*wide:((m.ms/60000*2.2-o.look*14)%wide+wide)%wide,ch=Yh-T-40,much=wisp?.22*ease(-4,6,sun):(.4+.5*Math.min(1,cover))*(1-deck*(o.kind==='snow'?.62:wet?.34:.48));var tw=tile.width,th=tile.height,twice=doubled(tile);if(o.air)o.drift={sheet:twice,wide:wide,at:shift/wide,top:T-2,high:ch,much:much,pace:wet?9:3.200};else{x.globalAlpha=much;x.imageSmoothingQuality='high';x.drawImage(twice,shift/wide*tw,0,W/wide*tw,th,L,T-2,W,ch);x.globalAlpha=1;twice.width=twice.height=0}}}

    // A crown: one body, and a dozen smaller tufts around its top, no two alike, so its outline is leaves and not a curve.
    function plant(px,py,z,k){x.beginPath();x.ellipse(px,py-z*.2,z*1.050,z*.62,0,0,7);x.ellipse(px+z*.75,py-z*.05,z*.7,z*.45,0,0,7);
      for(var i=0;i<14;i++){var s=rand(k*.37+i*5.1),turn=Math.PI*(1.040+i/13*.92),r=z*(.13+.17*s),far=.86+.3*rand(k*.61+i*9.7),X=px+z*.28+Math.cos(turn)*z*1.230*far,Y=py-z*.12+Math.sin(turn)*z*.62*far;x.moveTo(X+r,Y);x.ellipse(X,Y,r*1.150,r*.85,0,0,7)}x.fill()}
    // Real buildings and bridges, placed by where they stand.
    function from(lat,lon,high){var dx=(lon-here.lon)*111320*Math.cos(here.lat*D),dy=(lat-here.lat)*110570,d=Math.sqrt(dx*dx+dy*dy),p=spot(Math.atan2(high-(here.eye||6)-d*d/14.8e6,d)/D,(Math.atan2(dx,dy)/D+360)%360);return p&&{x:p[0],y:p[1],d:d}}
    function marks(set){
      set.towers.map(function(t,i){return{t:t,i:i,p:from(t[0],t[1],t[2]),q:from(t[0],t[1],0)}}).filter(function(e){return e.p&&e.p.x>L-90&&e.p.x<L+W+90}).sort(function(a,b){return b.p.d-a.p.d}).forEach(function(e){
        var t=e.t,w=t[3]/e.p.d*S*(e.p.d<900?.8:1),h=e.q.y-e.p.y,X=e.p.x,Y=e.p.y,B=Yh+3,c=mix(haze,land,wet?.24:.42);
        x.fillStyle=css(c);x.beginPath();var top=t[4],peak=t[5]&&from(t[0],t[1],t[5]).y;
        if(top==='taper'){x.moveTo(X-w/2,B);x.lineTo(X-w*.33,Y);x.lineTo(X+w*.33,Y);x.lineTo(X+w/2,B)}
        else if(top==='slant'){x.moveTo(X-w/2,B);x.lineTo(X-w/2,Y+h*.1);x.lineTo(X+w/2,Y);x.lineTo(X+w/2,B)}
        else if(top==='steps'){[[.5,.3],[.4,.72],[.29,.9],[.17,1]].forEach(function(q){x.rect(X-w*q[0],B-(B-Y)*q[1],w*q[0]*2,(B-Y)*q[1])})}
        else if(top==='crown'){x.rect(X-w/2,Y+h*.16,w,B-Y-h*.16);x.moveTo(X-w*.42,Y+h*.17);x.quadraticCurveTo(X-w*.3,Y-h*.02,X,Y-h*.1);x.quadraticCurveTo(X+w*.3,Y-h*.02,X+w*.42,Y+h*.17)}
        else if(top==='point'){x.rect(X-w/2,Y+h*.12,w,B-Y);x.moveTo(X-w*.36,Y+h*.125);x.lineTo(X,peak||Y);x.lineTo(X+w*.36,Y+h*.125)}
        else if(top==='jenga'){for(var j=0;j<7;j++)x.rect(X-w/2+(rand(j)-.5)*w*.34,Y+h*j/7,w,h/7+1)}
        else x.rect(X-w/2,Y,w,B-Y);
        x.fill();if(peak&&top!=='point'){x.beginPath();x.moveTo(X-Math.max(.7,w*.045),Y+2);x.lineTo(X,peak);x.lineTo(X+Math.max(.7,w*.045),Y+2);x.fill()}
        // Windows, sparse, and fewer as the night goes on.
        if(night>.05&&B-Y>8)for(var wy=4;wy<B-Y-3;wy+=5)for(var wx=1;wx<w*.8;wx+=4)if(rand(e.i*7+wx*17.3+wy*5.1)>.86){x.fillStyle='rgba(255,'+(188+rand(wx+wy+e.i)*52|0)+','+(120+rand(e.i+wx)*60|0)+','+night*(.12+.34*rand(wy*3+wx+e.i))*(o.kind==='fog'?.4:1)+')';x.fillRect(X-w*.4+wx,Y+wy+(top==='flat'||top==='taper'?0:h*.12),1.500,1.700)}});
      /* A suspension bridge, whole: the shore it leaves from, towers that step in as they rise, the cable's true curve over
         them, and hangers as fine as they would be from here. After dark a few lamps, and a red one on each tower. */
      set.bridges.forEach(function(b){
        function P(t,high){return from(b.ends[0][0]+(b.ends[1][0]-b.ends[0][0])*t,b.ends[0][1]+(b.ends[1][1]-b.ends[0][1])*t,high)}
        var body=mix(mix(hex('#141219'),hex(b.paint||'#3a4048'),ease(-8,6,sun)),haze,o.kind==='fog'?.62:.3+.1*night),fog=o.kind==='fog'?.4:1;x.lineJoin='round';x.lineCap='butt';
        function cable(t){if(t<0)return b.tower+(b.deck-b.tower)*Math.pow(t/-b.side,.94);if(t>1)return b.tower+(b.deck-b.tower)*Math.pow((t-1)/b.side,.94);return b.tower-(b.tower-b.deck)*b.sag*(1-Math.pow(2*t-1,2))}
        function run(f,t0,t1,wide){x.lineWidth=wide;x.beginPath();for(var n=0;n<=48;n++){var t=t0+(t1-t0)*n/48,p=P(t,f(t));if(p)x[n?'lineTo':'moveTo'](p.x,p.y)}x.stroke()}
        var a0=P(-b.side,b.deck),z0=P(1+b.side,b.deck);if(!a0||!z0)return;
        // The near shore: a low headland that carries the road out to the first pier.
        if(b.shore){var hill=mix(haze,land,.9),far0=a0.x-L,h0=Yh-a0.y;x.fillStyle=css(hill);x.beginPath();x.moveTo(L-9,Yh+.5);for(var n=0;n<=60;n++){var u=n/60,X=L-9+(far0+9)*u;x.lineTo(X,Yh-h0*(1.050+.5*Math.sin(u*2.600+.5)*(1-u*u)+.05*Math.sin(u*23)*(1-u)))}for(n=1;n<=12;n++){u=n/12;x.lineTo(a0.x+h0*1.500*u,Yh-h0*1.050*(1-u*u*(3-2*u)))}x.closePath();x.fill()}
        x.strokeStyle=x.fillStyle=css(body);
        // Hangers, then the road, then the cables, then the towers.
        x.globalAlpha=.42;x.lineWidth=.5;x.beginPath();for(var k=-b.side;k<=1+b.side;k+=.0135){var u0=P(k,cable(k)),v0=P(k,b.deck);if(u0&&v0&&v0.y-u0.y>1.500){x.moveTo(u0.x,u0.y);x.lineTo(v0.x,v0.y)}}x.stroke();x.globalAlpha=1;
        run(function(){return b.deck},-b.side,1+b.side,2.400);run(cable,-b.side,0,1.250);run(cable,0,1,1.250);run(cable,1,1+b.side,1.250);
        [0,1].forEach(function(t){var a=P(t,b.tower),f=P(t,0);if(!a)return;var w=b.wide/a.d*S*.34,h=f.y-a.y;x.beginPath();[[0,.72],[.22,.8],[.45,.9],[.7,1]].forEach(function(s){x.rect(a.x-w*s[1],a.y+h*s[0],w*s[1]*2,h*(1-s[0]))});x.rect(a.x-w*.5,a.y-h*.012,w,h*.02);x.rect(a.x-w*1.500,f.y-h*.045,w*3,h*.045);x.fill();
          if(night>.05){var red=night*fog*.85,rr=x.createRadialGradient(a.x,a.y-1,0,a.x,a.y-1,9);rr.addColorStop(0,'rgba(255,74,54,'+.4*red+')');rr.addColorStop(1,'rgba(255,74,54,0)');x.fillStyle=rr;x.fillRect(a.x-9,a.y-10,18,18);x.fillStyle='rgba(255,96,72,'+red+')';x.beginPath();x.arc(a.x,a.y-1,1.200,0,7);x.fill();x.fillStyle=css(body)}});
        if(night>.05)for(k=-b.side+.02;k<1+b.side;k+=.041){var lp=P(k,b.deck+4);if(lp){x.fillStyle='rgba(255,196,128,'+night*fog*(.34+.3*rand(k*91))+')';x.beginPath();x.arc(lp.x,lp.y,.9,0,7);x.fill()}}})}

    // Where people live by the water: a few warm lights along the foot of the land, and what the water makes of them.
    function harbor(){var own=here.lat*3.100+here.lon;for(var i=0;i<90;i++){var X=L+rand(i*7.7+own)*W,az=o.look+2*Math.atan((X-o.width/2)/S/2)/D,h=Math.max(Sky.ridge(0,az),Sky.ridge(1,az))*o.hills*S*D;if(h<5)continue;var y=Yh-1.500-Math.pow(rand(i*3.9),2.200)*Math.min(h*.5,34),a=night*(.16+.5*rand(i*5.3))*(o.kind==='fog'?.35:1);
      x.fillStyle='rgba(255,'+Math.round(192+rand(i)*44)+',138,'+a+')';x.beginPath();x.arc(X,y,.7+.7*rand(i*2.2),0,7);x.fill();
      if(Yh-y<9){var deep=9+13*rand(i*8.3);g=x.createLinearGradient(0,Yh,0,Yh+deep);g.addColorStop(0,'rgba(255,206,150,'+a*.24+')');g.addColorStop(1,'rgba(255,206,150,0)');x.fillStyle=g;x.fillRect(X-1.100,Yh,2.200,deep)}}}

    // Open water: the sky laid flat and darker, with the light running down it.
    function water(){
      var deepw=mix(mix(col[1],col[2],.5),hex('#050a12'),.62);g=x.createLinearGradient(0,Yh,0,o.height);g.addColorStop(0,css(mix(col[3],deepw,.45)));g.addColorStop(.3,css(deepw));g.addColorStop(1,css(mix(deepw,hex('#04060a'),.6)));x.fillStyle=g;x.fillRect(L,Yh-.4,W,H);
      x.save();x.beginPath();x.rect(L,Yh,W,H);x.clip();x.globalAlpha=.34;x.translate(0,Yh);x.scale(1,-.62);var deep0=Math.min(330,Yh-T);x.drawImage(canvas,0,(Yh-deep0+o.bleed.y)*q,W*q,deep0*q,L,0,W,deep0);x.restore();
      for(var rp=0;rp<70;rp++){var ry=Yh+3+Math.pow(rand(rp*2.7),1.600)*(o.height-Yh),rw=60+rand(rp*4.4)*260;x.fillStyle=css(rand(rp)>.5?mix(col[2],col[3],.5):deepw,.05+.07*rand(rp*6));x.fillRect(L+rand(rp*8.1)*W-rw/2,ry,rw,1+rand(rp)*1.600)}
      glitter(0,1)}
    // The town, once it is dark.
    function town(){
      for(var i=0;i<150;i++){var la=Math.floor(rand(i*5.3)*360),dd=((la-o.look+540)%360)-180;if(Math.abs(dd)>62||Sky.wet(la))continue;var ls=spot(0,la+rand(i*2.9)),ly=Yh-Sky.ridge(2,la)*o.hills*S*D+14+Math.pow(rand(i*8.8),1.500)*62;x.fillStyle='rgba(255,'+Math.round(190+rand(i)*50)+',130,'+(night*(.25+.6*rand(i*4.4))*(o.kind==='fog'?.4:1))+')';x.beginPath();x.arc(ls[0],ly,.8+rand(i*6.1)*1.100,0,7);x.fill()}}
    // Hills, far to near. Each takes on less of the sky and more of the land.
    var month=Sky.local(m.ms).getUTCMonth(),warm0=here.lat<0?month<3||month>9:month>3&&month<10,land=mix(hex('#03050a'),hex(here.land[warm0?1:0]),ease(-8,16,sun)*(1-grey*.4)),haze=mix(col[3],col[2],.35),veil=mix(haze,mix(hex('#141a24'),hex('#dfe4e6'),ease(-9,10,sun)),o.kind==='rain'?.16:.7);
    var opposite=Math.max(0,-Math.cos((m.sun.az-o.look)*D))*ease(-3,1,sun)*(1-ease(5,14,sun))*(1-grey);
    var snowy=here.snow&&!(here.summer&&month+1>=here.summer[0]&&month+1<=here.summer[1]);
    function hill(t,layer){
      if(layer===2&&here.sea&&here.sea.indexOf('1')>=0)water();
      // Over open water there is no near shore: the view ends at the far one.
      if(here.open&&layer>1){if(layer===2&&night>.05&&here.dim&&!here.marks)harbor();return}
      var c=mix(haze,land,wet?t*.8+.1:t);if(layer===0&&opposite)c=mix(c,hex('#d08066'),opposite*.6);if(moonlight)c=mix(c,hex('#5b6a86'),.10*moonlight*(1-t));
      var pts=[],step=3;for(var px=L-step;px<=L+W+step;px+=step){var az=o.look+2*Math.atan((px-o.width/2)/S/2)/D,h=Sky.ridge(layer,az)*o.hills;pts.push([px,Yh-h*S*D,az])}
      var peak=pts.reduce(function(a,p){return Math.min(a,p[1])},1e9);x.fillStyle=css(c);if(snowy&&layer<(here.snow==='far'?1:2)&&peak<Yh-90){g=x.createLinearGradient(0,peak,0,Yh);var white=mix(c,mix(mix(hex('#39455f'),hex('#8f9db4'),moonlight),hex('#ffffff'),ease(-8,10,sun)),.72);g.addColorStop(0,css(white));g.addColorStop(.32,css(mix(c,white,.7)));g.addColorStop(.62,css(c));g.addColorStop(1,css(c));x.fillStyle=g}x.beginPath();x.moveTo(L-9,H);pts.forEach(function(p){x.lineTo(p[0],p[1])});x.lineTo(L+W+9,H);x.closePath();x.fill();
      // What grows along the nearer ridges.
      if(layer>1&&here.trees)for(var a0=Math.floor((o.look-75)*4);a0<(o.look+75)*4;a0++){var k=((a0%1440)+1440)%1440,rr=rand(k*3.1+layer*50);if(rr>(layer===2?.42:.3)*here.trees)continue;var ta=a0/4+rand(k+layer)*.2,s=spot(0,ta);if(!s||Sky.wet(ta))continue;plant(s[0],Yh-Sky.ridge(layer,ta)*o.hills*S*D,(layer===2?5:11)*(.7+rand(k*7.7)*1.100),k)}
      if(layer===1&&here.marks)marks(LANDMARKS[here.marks]);
      if(o.kind==='fog'||wet){var f=o.kind==='fog'?[.94,.9,.8,.5][layer]*(.4+.6*weight):[.55,.35,.12,0][layer],top=Yh-(o.kind==='fog'?[220,130,50,-25][layer]:120);g=x.createLinearGradient(0,top,0,top+190);g.addColorStop(0,css(veil,0));g.addColorStop(.6,css(veil,f));g.addColorStop(1,css(veil,f*.8));x.fillStyle=g;x.fillRect(L,top,W,H)}
      // Even clear air has depth: a breath of the sky's own color settles between the far ridges, more of it under cloud.
      else if(layer<3){var air=[.5,.34,.16][layer]*(.65+.35*Math.min(1,(o.cover||0)*2))*(1-.65*night),from=Yh-[210,130,60][layer],foot=here.sea?0:20;g=x.createLinearGradient(0,from,0,Yh+foot);g.addColorStop(0,css(haze,0));g.addColorStop(1,css(haze,air));x.fillStyle=g;x.fillRect(L,from,W,Yh+foot-from);if(!here.sea){g=x.createLinearGradient(0,Yh+20,0,Yh+120);g.addColorStop(0,css(haze,air));g.addColorStop(1,css(haze,0));x.fillStyle=g;x.fillRect(L,Yh+20,W,100)}}
      if(layer===2&&night>.05&&here.town!==0)town()}
    // Fog that can move: a low bank of it along the ridges, thin at every edge.
    function bank(){
      if(o.air&&o.kind==='fog'){var bank=tinted(cloud(.8),css(veil),css(veil)),two=doubled(bank),tx=two.getContext('2d');tx.globalCompositeOperation='destination-in';g=tx.createLinearGradient(0,0,0,two.height);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.5,'#000');tx.fillStyle=g;tx.fillRect(0,0,two.width,two.height);
        var broad=Math.max(2300,W);o.drift={sheet:two,wide:broad,at:o.at||0,top:Yh-330,high:480,much:.5*weight,pace:5}}}
    // The foot of the land falls quiet, so the apps need nothing behind them.
    function foot(){
      g=x.createLinearGradient(0,Yh+10,0,o.height);g.addColorStop(0,css(mix(land,hex('#04060a'),.5),0));g.addColorStop(1,css(mix(land,hex('#04060a'),.72),.92));x.fillStyle=g;x.fillRect(L,Yh,W,H);}
    open();darkness();planets();moon();sunlight();overhead();[.46,.68,.86,.97].forEach(hill);bank();foot();
    // Grain as fine as the screen itself.
    x.setTransform(1,0,0,1,0,0);x.fillStyle=noiseTile(x);x.fillRect(0,0,canvas.width,canvas.height);x.setTransform(q,0,0,q,o.bleed.x*q,o.bleed.y*q)}
  return{paint:paint,held:function(){return Object.keys(clouds).length},
    // When nobody is under this sky any more.
    clear:function(){Object.keys(clouds).forEach(function(k){clouds[k].width=clouds[k].height=0});clouds={};kept=[]}}
})();
