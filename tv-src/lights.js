/* Lamps that follow the picture. Three colors are taken from it, left, center and right, and each lamp eases to its own.
   Nothing here runs until a Hue Bridge is connected (tools/connect-lights.js). It is a guest in the room: it only
   touches lamps that are already on, never makes one brighter than it was found, lets go of any lamp somebody changes by
   hand, and puts the rest back when Home goes. Loaded after tv-shell.js, whose way of leaving it listens to. */
window.Lights=(function(){
  'use strict';
  var KEY='gallery-home-lights',FOUND='gallery-home-lights-found',H=window.Home,set=read(KEY),told=[],want=null,up=!document.hidden,mine={},theirs={},line={},waiting={},retry={},tries={},soon=0,since=Date.now();
  function read(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
  function keep(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
  function thing(v){return!!v&&typeof v==='object'&&!Array.isArray(v)}
  function connected(){return!!(thing(set)&&set.host&&set.user&&Array.isArray(set.lamps)&&set.lamps.length)}
  // A bridge that does not answer is given up on after four seconds. What it refuses comes back as an ordinary answer.
  function ask(method,path,body){
    var stop=new AbortController(),late=setTimeout(function(){stop.abort()},4000);function done(){clearTimeout(late)}
    var a=fetch('http://'+set.host+'/api/'+set.user+path,{method:method,body:body?JSON.stringify(body):undefined,signal:stop.signal}).then(function(r){return r.json()}).then(function(j){
      var no=Array.isArray(j)&&j.filter(function(x){return x&&x.error})[0];if(no){var e=Error('the bridge said no');e.type=no.error.type;throw e}return j});
    a.then(done,done);return a}

  // A color as Hue wants it.
  function xy(c){var r=light(c[0]),g=light(c[1]),b=light(c[2]),X=r*.4124+g*.3576+b*.1805,Y=r*.2126+g*.7152+b*.0722,Z=r*.0193+g*.1192+b*.9505,s=X+Y+Z;return s<1e-4?[.3127,.329]:[X/s,Y/s]}
  /* A lamp cannot make every color. It is asked only for the nearest one it can, or it would report back something else
     and seem to have been changed by hand. */
  function within(p,g){
    if(!Array.isArray(g)||g.length!==3)return p;var best=null,least=1e9,signs=g.map(function(a,i){var b=g[(i+1)%3];
      var dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy))),q=[a[0]+t*dx,a[1]+t*dy],d=far(p,q);if(d<least){least=d;best=q}
      return dx*(p[1]-a[1])-dy*(p[0]-a[0])>0});
    return signs[0]===signs[1]&&signs[1]===signs[2]?p:best}
  function far(a,b){return Math.sqrt(Math.pow(a[0]-b[0],2)+Math.pow(a[1]-b[1],2))}
  function light(v){v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)}
  /* Lightness, color strength and hue as the eye judges them (Oklab), and the way back, giving up strength for a color no
     screen can show. */
  function seen(r,g,b){r=light(r);g=light(g);b=light(b);var l=Math.cbrt(.4122*r+.5363*g+.0515*b),m=Math.cbrt(.2119*r+.6807*g+.1074*b),s=Math.cbrt(.0883*r+.2817*g+.63*b),x=1.978*l-2.4286*m+.4506*s,y=.0259*l+.7828*m-.8087*s;return[.2105*l+.7936*m-.0041*s,Math.sqrt(x*x+y*y),Math.atan2(y,x)*180/Math.PI]}
  function shown(L,C,h){for(;;C*=.96){var a=C*Math.cos(h*Math.PI/180),b=C*Math.sin(h*Math.PI/180),l=Math.pow(L+.3963*a+.2158*b,3),m=Math.pow(L-.1056*a-.0639*b,3),s=Math.pow(L-.0895*a-1.2915*b,3),c=[4.0767*l-3.3077*m+.231*s,-1.2685*l+2.6098*m-.3413*s,-.0042*l-.7034*m+1.7076*s];
      if(C<.002||c.every(function(v){return v>-.0005&&v<1.0005}))return c.map(function(v){v=Math.max(0,Math.min(1,v));return Math.round(255*(v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055))})}}
  function apart(a,b){return Math.abs(((a-b+540)%360+360)%360-180)}
  function rise(a,b,v){v=Math.max(0,Math.min(1,(v-a)/(b-a)));return v*v*(3-2*v)}
  function skin(C,hue){return C<.115&&apart(hue,50)<24}
  /* The color each third of the picture gives the room. Not an average, which turns a sunset gray: one family of hue is
     found that holds the whole picture together, and one other that stands out against it. The one that stands out goes to
     the third that has most of it, and to another only if it is the stronger there too, so the three always belong together.
     was: the colors before, for a sky that changes slowly; it takes a real change to move from one hue to another.
     own: somebody's own photo, where the colors of skin count for little and stay faint. */
  function thirds(d,w,h,was,own){
    var P=[[],[],[]],wide=[],keen=[],z,i,k,old=(was||[]).map(function(c){return seen(c[0],c[1],c[2])});for(i=0;i<72;i++)wide[i]=keen[i]=0;
    for(var y=0;y<h;y++)for(var x=0;x<w;x++){i=(y*w+x)*4;var c=seen(d[i],d[i+1],d[i+2]),q=c[1]*rise(.05,.22,c[0]);
      if(own&&skin(c[1],c[2]))q*=.1;
      P[Math.min(2,Math.floor(x*3/w))].push([c[0],c[1],c[2],q,Math.max(d[i],d[i+1],d[i+2])]);
      if(q>.002)for(k=-7;k<8;k++){var t=1-k*k/64,n=(Math.floor(c[2]/5)+k+144)%72;wide[n]+=q*t;keen[n]+=q*q*q*q*t}}
    function near(hue,by){return 1-Math.min(1,Math.pow(apart(hue,by)/45,2))}
    function peak(list,not){var best=-1,most=0;list.forEach(function(v,n){var a=n*5+2.5;if(not!==undefined)v*=rise(55,110,apart(a,not));
        old.forEach(function(o){if(o[1]>.03&&apart(o[2],a)<25)v*=1.12});if(v>most){most=v;best=a}});return best<0?null:{hue:best,much:most}}
    var main=peak(wide);if(!main)main={hue:80,much:0};var other=peak(keen,main.hue),had=old.map(function(o){return!!(other&&o[1]>.03&&apart(o[2],other.hue)<40)}),any=had.indexOf(true)>=0;
    // What there is of one family in a third: its color, strongest parts first, and how much of the third it covers.
    function part(p,hue,keenly){var a=0,b=0,l=0,n=0,cover=0,power=0,much=0;p.forEach(function(c){var t=near(c[2],hue),v=t*c[3]*c[3];if(!v)return;much+=v;if(keenly)v*=c[3]*c[3];a+=v*Math.cos(c[2]*Math.PI/180);b+=v*Math.sin(c[2]*Math.PI/180);l+=v*c[0];n+=v;power+=v*c[1];cover+=t*rise(.006,.03,c[1])});
      return n?{hue:Math.atan2(b,a)*180/Math.PI,much:much/p.length,strong:power/n,light:l/n,cover:cover/p.length}:{hue:hue,much:0,strong:0,light:.6,cover:0}}
    var M=P.map(function(p){return part(p,main.hue)}),O=P.map(function(p){return part(p,other?other.hue:0,true)}),lead=0;
    for(z=1;z<3;z++)if(O[z].much*(had[z]?1.35:1)>O[lead].much*(had[lead]?1.35:1))lead=z;
    var all=0,rest=0;for(z=0;z<3;z++){all+=M[z].much;rest+=O[z].much}
    var worth=other&&O[lead].strong>(any?.045:.055)&&rest>all*(any?.07:.1);
    return P.map(function(p,z){
      var takes=worth&&(z===lead||O[z].much>M[z].much*(had[z]?.8:1.25)),f=takes?O[z]:M[z],bright=0,vivid=0;p.forEach(function(c){bright+=c[4];if(c[3]>.04)vivid++});
      // A third full of some other hue still joins the rest, quietly, rather than going gray or its own way.
      if(!takes&&f.cover<.15&&vivid>p.length*.4){f=part(P[0].concat(P[1],P[2]),main.hue);f.strong*=.7;f.cover=.3}
      // Faint color is made plain enough to see on a wall. What is really gray stays gray, and a little of a strong color stays a little.
      var C=Math.max(f.strong,.17*(1-Math.exp(-f.strong*13)))*rise(.008,.028,f.strong)*(takes?.6+.4*rise(0,.15,f.cover):rise(0,.3,f.cover));
      if(own&&skin(f.strong,f.hue))C=Math.min(C,.04);if(f.light>.8)C*=1-.4*rise(.8,.92,f.light);
      return shown(Math.max(.5,Math.min(.8,f.light)),C,f.hue).concat(Math.round(bright/p.length*(takes?.75+.25*rise(0,.2,f.cover):1)))})}
  // Only the part that fills the screen is looked at, around the picture's focal point.
  function sample(source,at,was,own){
    var c=document.createElement('canvas'),W=source.naturalWidth||source.width,T=source.naturalHeight||source.height,w=Math.min(W,T*16/9),h=w*9/16,p=(at||'50% 50%').split(' ').map(parseFloat);c.width=48;c.height=27;
    var x=c.getContext('2d');x.drawImage(source,(W-w)*p[0]/100,(T-h)*p[1]/100,w,h,0,0,48,27);return thirds(x.getImageData(0,0,48,27).data,48,27,was,own)}

  /* What a lamp should do for its third of the picture, never brighter than it was. A lamp that only does white takes the
     warmth of the color instead: red over blue gives the warmth of the white nearest to it. */
  function aim(l,was,lamp){
    var can=thing(lamp.capabilities)&&lamp.capabilities.control||{},c=want.colors[l.zone===undefined?1:l.zone]||want.colors[1],to={bri:Math.max(1,Math.min(was.bri,Math.round(was.bri*(.18+.82*Math.min(1,(c[3]===undefined?120:c[3])/170)))))};
    if(was.xy)to.xy=within(xy(c),can.colorgamut).map(function(v){return+v.toFixed(4)});
    else if(was.ct){var t=can.ct||{};to.ct=Math.round(Math.max(t.min||153,Math.min(t.max||500,153+440*Math.max(0,(c[0]-c[2])/(c[0]+c[2]+1)))))}
    return to}
  function note(s){return{bri:s.bri,mode:s.colormode,xy:s.xy,ct:s.ct,hue:s.hue,sat:s.sat}}

  /* Has somebody touched it? A lamp is still ours if it is as we last set it, as the bridge reports that, or as it was
     just before (a change can be lost on the way). While it eases across, anything between the two will do. */
  function like(s,t){if(!t||Math.abs(s.bri-t.bri)>3)return false;if(t.mode==='ct'&&s.colormode&&s.colormode!=='ct')return false;if(t.xy&&t.mode!=='ct')return!!s.xy&&far(s.xy,t.xy)<=.015;return!t.ct||Math.abs(s.ct-t.ct)<=8}
  function between(s,a,b){function mid(v,p,q,by){return p===undefined||q===undefined||v>=Math.min(p,q)-by&&v<=Math.max(p,q)+by}
    return mid(s.bri,a.bri,b.bri,3)&&(!s.xy||!a.xy||!b.xy||mid(s.xy[0],a.xy[0],b.xy[0],.05)&&mid(s.xy[1],a.xy[1],b.xy[1],.05))&&(s.xy||mid(s.ct,a.ct,b.ct,8))}
  function ours(s,m){return like(s,m.now)||like(s,m.said)||like(s,m.before)||Date.now()-m.at<m.ms+2000&&between(s,m.before,m.now)}

  /* What each lamp was doing is kept from before its first change until it has been put back, where the next page can
     find it in case this one closes too soon. That page and this one may both be at it, so it is read afresh every time. */
  function look(id){var all=read(FOUND);if(thing(all))mine=all;var m=mine[id];return thing(m)&&thing(m.was)&&m.was.bri>0&&thing(m.now)&&thing(m.before)?m:null}
  function save(id,m){look(id);if(m)mine[id]=m;else delete mine[id];keep(FOUND,mine)}

  /* The one thing done to a lamp: look at it, then take it to where it now belongs, the picture's color while Home is up
     and what it was before when Home has gone. Looking first is what keeps it from undoing somebody's own change. */
  function tend(id){
    if(waiting[id]||!connected())return;waiting[id]=true;clearTimeout(retry[id]);
    line[id]=(line[id]||Promise.resolve()).then(function(){waiting[id]=false;return go(id)}).then(function(){tries[id]=0},function(e){
      if(e&&e.type===1){set=null;return} // the bridge no longer knows this television
      // Asked again after 2 seconds, then 8, and so on, for about twenty minutes. The next picture also asks.
      var n=tries[id]=(tries[id]||0)+1;clearTimeout(retry[id]);if(n<9)retry[id]=setTimeout(function(){tend(id)},Math.min(300000,500*Math.pow(4,n)))})}
  function follows(id){return up&&want&&!theirs[id]?set.lamps.filter(function(l){return String(l.id)===id})[0]:null}
  function go(id){
    var m=look(id);if(!connected()||!follows(id)&&(!m||m.back))return;
    return ask('GET','/lights/'+id).then(function(lamp){
      var s=lamp&&lamp.state,l=follows(id),m=look(id);if(!s||!l&&(!m||m.back))return;
      function letGo(){save(id,null);if(up)theirs[id]=true}
      if(!s.on||!(s.bri>0)||s.effect&&s.effect!=='none')return letGo();
      if(s.reachable===false){if(l)return;throw Error('out of reach')}
      // Put back moments ago and perhaps still on its way there: what it was then is what it was, not what it is passing through.
      if(m&&m.back){if(Date.now()-m.back<20000&&(like(s,m.was)||between(s,m.now,m.was)))delete m.back;else m=null}
      else if(m&&!ours(s,m)){if(!like(s,m.was))return letGo();m=null}
      if(!l){
        if(!m)return save(id,null);var w=m.was,b={bri:w.bri,transitiontime:10};if(w.mode==='ct'&&w.ct)b.ct=w.ct;else if(w.mode==='hs'&&w.hue!==undefined){b.hue=w.hue;b.sat=w.sat}else if(w.xy)b.xy=w.xy;else if(w.ct)b.ct=w.ct;
        return ask('PUT','/lights/'+id+'/state',b).then(function(){m.back=Date.now();save(id,m)},refused)}
      m=m||{was:note(s)};var to=aim(l,m.was,lamp),ms=want.ms;if(m.now&&JSON.stringify(m.now)===JSON.stringify(to)&&(like(s,m.now)||like(s,m.said))){save(id,m);return}
      m.before=note(s);m.now=to;m.said=null;m.at=Date.now();m.ms=ms;save(id,m);
      return ask('PUT','/lights/'+id+'/state',Object.assign({transitiontime:Math.round(ms/100)},to)).then(function(){setTimeout(function(){learn(id,to)},ms+700)},refused);
      // Switched off between the looking and the asking, or a lamp that will not do this. Either way it is let go.
      function refused(e){if(e&&e.type>1&&e.type<900)return letGo();throw e}})}
  // Some lamps round off what they are told. Once it has arrived, how the bridge describes it is noted too.
  function learn(id,to){line[id]=(line[id]||Promise.resolve()).then(function(){
      var m=look(id);if(!connected()||!up||!m||m.back||JSON.stringify(m.now)!==JSON.stringify(to))return;return ask('GET','/lights/'+id).then(function(lamp){
        var s=lamp&&lamp.state,m=look(id);if(!s||!s.on||!m||m.back||JSON.stringify(m.now)!==JSON.stringify(to)||Math.abs(s.bri-to.bri)>3||to.xy&&(!s.xy||far(s.xy,to.xy)>.12)||to.ct&&Math.abs(s.ct-to.ct)>40)return;m.said=note(s);save(id,m)})}).catch(function(){})}

  // One change at a time, and only the newest: a bridge falls behind if it is hurried.
  function show(colors,ms){want={colors:colors,ms:ms||1600};told.forEach(function(f){f(colors,want.ms)});follow()}
  function follow(){if(!connected()||!up||!want)return;clearTimeout(soon);soon=setTimeout(function(){if(up&&want&&connected())set.lamps.forEach(function(l){tend(String(l.id))})},150)}
  function restore(){clearTimeout(soon);if(!connected())return;look('');Object.keys(mine).forEach(tend)}
  /* Going and coming. There are 190 ms between being told to go and the page closing, so it starts at once; what is not
     done by then is done by the next page, which the Home Helper loads out of sight. */
  function back(){up=false;restore()}
  function come(){if(document.hidden)return;if(!up){up=true;theirs={};since=Date.now();if(want)want.ms=Math.min(want.ms,2600)}follow()}
  // A theme with nothing on the wall gives the lamps back while it is up.
  function nothing(){want=null;restore()}

  /* Where the colors come from. A picture brings its own, worked out beforehand (lights/colors.py); one that has none, such
     as the owner's own, is looked at, or if that is not allowed gives its average. A painted sky is looked at as it is drawn. */
  function wanted(){return connected()||told.length>0}
  function pictured(d){return!!(d&&(d.picture||d===H.directions.pleinair))}
  function of(art,image){if(window.GLOW&&GLOW[art.file])return GLOW[art.file];if(!/^https?:/.test(art.src||''))try{return sample(image,art.at,null,art.own)}catch(e){}
    var m=/^#(..)(..)(..)$/.exec(art.tone||'');if(!m)return null;var c=m.slice(1).map(function(x){return parseInt(x,16)});c.push(Math.max.apply(0,c));return[c,c,c]}
  var layer=H.layer;H.layer=function(art,image){
    // Encore hangs a picture only once the apps have gone.
    if(wanted()&&art&&(pictured(H.directions[H.name])||H.resting))setTimeout(function(){var c=of(art,image);if(c)show(c,2600)},0);
    return layer.apply(this,arguments)};
  if(window.SkyPaint){var paint=SkyPaint.paint,before=0,last=null,then=0,sky=null;
    SkyPaint.paint=function(c,o){var r=paint.apply(this,arguments);if(o&&o.only||!wanted())return r;last=c;var wait=1500-(Date.now()-before);
      // While a day is played the sky is drawn many times a second. The last one drawn always counts.
      if(wait<=0)skyNow();else if(!then)then=setTimeout(skyNow,wait);return r};
    // An hour passes slowly: from one minute to the next a lamp takes its time. The colors before are handed on, so it never wavers between two.
    var skyNow=function(){clearTimeout(then);then=0;var now=Date.now(),slow=sky&&want&&want.colors===sky&&now-before>30000&&now-since>30000,c=last;before=now;last=null;if(!want||want.colors!==sky)sky=null;
      if(c&&H.name==='pleinair')try{sky=sample(c,'',sky);show(sky,slow?20000:4000)}catch(e){}}}
  Object.keys(H.directions).forEach(function(n){var d=H.directions[n];if(pictured(d))return;
    var start=d.start,rest=d.rest;d.start=function(){nothing();return start.apply(this,arguments)};d.rest=function(on){if(!on)nothing();return rest&&rest.apply(this,arguments)}});
  if(window.Playing)Playing.listen(function(){var p=Playing.now();if(p&&p.title&&want&&H.name&&!pictured(H.directions[H.name]))nothing()});

  ['enter','picture'].forEach(function(n){var f=H[n];H[n]=function(){come();return f.apply(this,arguments)}});
  if(window.TV&&TV.leave){var leave=TV.leave;TV.leave=function(){back();return leave.apply(this,arguments)}}
  document.addEventListener('visibilitychange',function(){if(document.hidden)back();else come()});window.addEventListener('pagehide',back);
  if(!up)restore();
  return{connected:connected,show:show,back:back,sample:sample,listen:function(f){told.push(f)}}
})();
