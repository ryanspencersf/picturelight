// Encore. It opens on the last thing you had on, from any source: the song itself when there is music, or else the app
// or the device. The ones before it stand below, each ready to pick up again, then the apps. Only what the television
// really knows is shown: for music the song and where it had got to, for everything else which one, and when.
(function(){
  'use strict';
  var H=window.Home,opt={mark:60,size:80,type:'Hanken Grotesk',open:900},HOUR=3600000;
  var page,hero,title,line,deck,play,lead,sleeve,before,behind,still,ground,room,grid,cards=[],shown,timer,swapTimer,moveTimer,roomTimer,floats,roomFor,turn=0;
  var DRAW={prev:'<path d="M18.500 6v12L9.500 12zM5.500 6h2.200v12H5.500z"/>',next:'<path d="M5.500 6v12l9-6zM16.300 6h2.200v12h-2.200z"/>',play:'<path d="M7.500 5v14l12-7z"/>',pause:'<path d="M6.500 5.500h3.800v13H6.500zM13.700 5.500h3.800v13h-3.800z"/>'};
  function solid(n){return'<svg class="icon solid" viewBox="0 0 24 24" width="34" height="34">'+DRAW[n]+'</svg>'}
  function clock(s){return Math.floor(s/60)+':'+('0'+Math.floor(s%60)).slice(-2)}
  // A device on an HDMI port. Where it has a mark of its own among the apps, that is used; otherwise a plain drawing.
  var PAD='<svg class="mark" viewBox="0 0 64 34" width="WIDE" height="TALL" style="color:INK"><path fill-rule="evenodd" d="M12 1h6v32h-6A11 11 0 0 1 1 22V12A11 11 0 0 1 12 1zm-2 7a3.400 3.400 0 1 0 0 6.800A3.400 3.400 0 0 0 10 8zM46 1h6a11 11 0 0 1 11 11v10a11 11 0 0 1-11 11h-6zm8 18.500a3.400 3.400 0 1 0 0 6.800 3.400 3.400 0 0 0 0-6.800zM21 1h22v32H21zm2.500 2.500v27h17v-27z"/></svg>';
  // A device is known only by its name, so a mark is used where the name gives one away.
  var KNOWN=[[/apple ?tv/i,'com.apple.appletv','#17181c'],[/switch|nintendo/i,'pad','#c8102e'],[/play ?station|ps ?[345]/i,'pad','#0a3a8c'],[/xbox/i,'pad','#107c10'],[/steam/i,'pad','#1b2838']];
  function source(x){var a=Apps.by(x.id),d=!a||a.fixed||/hdmi/i.test(x.id),k=d&&KNOWN.filter(function(q){return q[0].test(x.name)})[0],on=d&&Apps.inputs().filter(function(i){return i.id===x.id})[0],port=(on&&on.port)||(/hdmi.?(\d)/i.exec(x.id)||[])[1],s=Platform.sample;
    return{id:x.id,at:x.at,name:x.name||a&&a.name||'',device:d,port:d?(on&&on.port)||(x.id==='hdmi.box'?'HDMI 2':x.id==='hdmi.game'?'HDMI 3':port?'HDMI '+port:'Device'):'',live:!!(on&&on.live)||s&&x.id==='hdmi.box',plate:k?k[2]:a?a.plate:'#26262a',ink:a&&!d?a.ink:'#fff',app:k&&k[1]!=='pad'?Apps.by(k[1]):!d&&a?a:null,pad:!!k&&k[1]==='pad',song:!!x.title,title:x.title||'',artist:x.artist||'',cover:x.cover||'',resume:x.resume}}
  function lift(c){return/^#(0[0-9a-f]){3}$|^#000$|^#1[0-7]1[0-9]1[0-9a-f]$/.test(c)?'#1b1c20':c}
  function sign(s,size,tone){var c=tone==='brand'?s.ink:tone;if(s.app&&s.app.ready)return mark(s.app,size,tone==='brand'?s.app.ink:tone);if(s.pad){var w=size*1.250;return PAD.replace('WIDE',w).replace('TALL',w*34/64).replace('INK',c)}
    var d=document.createElement('span');d.className='mark type';d.style.cssText='fill:none;color:'+c+';font:500 '+Math.round(Math.min(size*.4,size>300?300:44))+'px/1.150 var(--text)';d.textContent=s.name;return d.outerHTML}
  // Newest first. What is playing now is always first; if it is paused, it stands where it was last heard.
  function history(){var l=(Platform.recent()||[]).filter(function(x){return x&&x.id&&(x.name||x.title||Apps.by(x.id))}).map(source),p=Playing.now();if(!p||!p.title)return l;
    var mine=l.filter(function(s){return s.song&&Playing.same(s,p)})[0],id=p.source||mine&&mine.id||'spotify-beehive';l=l.filter(function(s){return s!==mine&&!(s.id===id&&!s.song)});
    var s=source({id:id,name:mine&&mine.name||p.name||(Apps.by(id)||{}).name||'Music',at:p.playing?Date.now():Math.max(mine?mine.at:0,p.heard),title:p.title,artist:p.artist,cover:p.cover,resume:p.resume!==undefined?p.resume:mine&&mine.resume});s.current=true;
    if(p.playing)return[s].concat(l);l.push(s);return l.sort(function(a,b){return b.at-a.at})}
  function alike(a,b){return a===b||!!a&&!!b&&!a.none&&!b.none&&a.id===b.id&&a.song===b.song&&(!a.song||Playing.same(a,b))}
  function when(t){var ago=Date.now()-t,d=new Date(t),n=new Date(),days=Math.round((new Date(n.getFullYear(),n.getMonth(),n.getDate())-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/(24*HOUR)),m=Math.round(ago/60000);
    if(m<2)return'just now';if(m<60)return m+' minutes ago';if(ago<6*HOUR){var h=Math.round(ago/HOUR);return h===1?'an hour ago':h+' hours ago'}
    if(!days)return d.getHours()<12?'this morning':'earlier today';if(days===1)return d.getHours()>=17?'last night':'yesterday';return days<7?['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d.getDay()]:days<14?'last week':'a while ago'}

  // Title face, weight, tracking, size against the dial, and the face for everything small.
  var TYPE={'Newsreader':['400','Newsreader','-.022em',1.040,'Geist'],'Newsreader Italic':['italic 400','Newsreader','-.02em',1.060,'Geist'],'Instrument Serif':['400','Instrument Serif','-.015em',1.140,'Geist'],'Geist':['500','Geist','-.045em',.9,'Geist'],'Hanken Grotesk':['400','Hanken Grotesk','-.04em',.94,'Hanken Grotesk']};
  function dress(){var t=TYPE[opt.type]||TYPE.Newsreader;title.style.font=t[0]+' '+opt.size*t[3]+'px/1.140 "'+t[1]+'"';title.style.letterSpacing=t[2];H.css('text','"'+t[4]+'",sans-serif')}
  // Every face and size stands on the same line, so the gap to the words below never changes.
  function seat(){var s=document.createElement('i');s.style.cssText='display:inline-block;width:0;height:0';title.firstChild.appendChild(s);var b=s.offsetTop;title.firstChild.removeChild(s);
    title.style.top=100-b+'px';H.css('centre',Math.round(36-(100-parseFloat(title.style.fontSize)*.7)/2)+'px');title.style.transformOrigin='0 '+b+'px';title.style.transform='scale('+Math.min(1,(1728-parseFloat(hero.style.left)+90)/title.offsetWidth)+')'}
  // Only the thing that is playing now has a place in time. Everything else keeps when it was last on.
  function fill(){if(!shown||!shown.current)return;var p=Playing.now();if(!p)return;var f=p.length?p.at/p.length:1,w=title.querySelector('.window');if(w){w.style.transform='translateX('+(f-1)*100+'%)';title.querySelector('.played').style.transform='translateX('+(1-f)*100+'%)'}
    line.querySelector('em').textContent=p.length?clock(p.at)+' of '+clock(p.length):p.playing?'':'Paused';if(play){var n=p.playing?'pause':'play';if(play.shows!==n){play.shows=n;play.innerHTML=solid(n)}}}

  /* The ground: the source's color, very dark, and its mark cropped by the edge of the screen. For music, the
     cover instead, softened once. It is a still picture, laid over the last one when the source changes. */
  function hue(s){var c=s.plate,v=[1,3,5].map(function(i){return parseInt(c.length>4?c.slice(i,i+2):c.charAt((i+1)/2)+c.charAt((i+1)/2),16)}),top=Math.max.apply(0,v),low=Math.min.apply(0,v);
    if(top-low<24){var k=/^#(.)(.)(.)$/.exec(s.ink);c=k?'#'+k[1]+k[1]+k[2]+k[2]+k[3]+k[3]:s.ink;v=[1,3,5].map(function(i){return parseInt(c.slice(i,i+2),16)});top=Math.max.apply(0,v);low=Math.min.apply(0,v);if(top-low<24)v=[120,128,150]}
    return v}
  function backdrop(s,ms){var d=document.createElement('div'),c=hue(s).join(',');d.style.backgroundImage='radial-gradient(1500px 1100px at 82% 34%,rgba('+c+',.26),rgba('+c+',.09) 46%,rgba('+c+',0) 78%)';
    if(s.song){d.style.backgroundImage='none';if(s.cover){var cover=new Image();cover.onload=function(){if(d.isConnected){d.insertBefore(softCopy(cover,'50% 50%',6,.3),d.firstChild);changed()}};cover.src=s.cover}
      d.innerHTML='<div class="fade" style="background:linear-gradient(to right,#08080a 38%,rgba(8,8,10,.55) 66%,rgba(8,8,10,.25)),linear-gradient(to top,#08080a 12%,rgba(8,8,10,0) 60%)"></div>'}
    else d.innerHTML='<div class="huge">'+sign(s,s.app&&s.app.ratio>1.700?680:820,'rgb('+c+')')+'</div><div class="fade" style="background:linear-gradient(to right,#08080a 30%,rgba(8,8,10,0) 74%),linear-gradient(to top,#08080a 14%,rgba(8,8,10,0) 58%)"></div>';
    Motion.dissolve(ground,d,ms)}
  function sheet(url){var i=document.createElement('i');i.style.backgroundImage='url("'+url+'")';return i}
  function ready(url,done){var i=new Image();i.onload=function(){(i.decode?i.decode():Promise.resolve()).then(go,go)};function go(){done(i)}i.src=url}

  // Before there is any history: a greeting, and the apps close at hand.
  var NOTHING={none:true};
  function greet(){var h=new Date().getHours();return h<5?'Good night':h<12?'Good morning':h<18?'Good afternoon':'Good evening'}
  function empty(){shown=NOTHING;H.watch();title.innerHTML='<span></span>';title.firstChild.textContent=greet();dress();sleeve.style.width='0';hero.style.left='96px';hero.style.width='1728px';seat();line.innerHTML='<span></span>';line.firstChild.textContent='What you open will be waiting for you here.';var d=document.createElement('div');Motion.dissolve(ground,d,300)}
  function set(s,again){if(s.none)return empty();var wide=s.device?427:240,p=s.current&&Playing.now(),fills=p&&p.length;shown=s;
    title.innerHTML=fills?'<span class="dim"></span><div class="window"><span class="played"></span></div>':'<span></span>';[].forEach.call(title.querySelectorAll('span'),function(e){e.textContent=s.song?s.title:s.name});
    dress();sleeve.style.width=wide+'px';lead.style.width=wide+'px';hero.style.left=96+wide+56+'px';hero.style.width=1728-wide-56+'px';seat();
    line.innerHTML='<span></span><em></em>';line.firstChild.textContent=s.song?s.artist||s.name:s.port||'Last open';line.lastChild.textContent=when(s.at);fill();changed();
    if(again)return;H.watch();
    var d=document.createElement('div');d.className='plate';if(s.song&&s.cover)ready(s.cover,function(){if(shown===s)Motion.dissolve(sleeve,sheet(s.cover),380)});
    else{d.style.background=lift(s.plate);d.innerHTML=sign(s,s.device?92:104,'brand')+(s.live&&Platform.sample?'<div class="live-now">Live</div>':'');Motion.dissolve(sleeve,d,300)}
    backdrop(s,420)}
  function show(s){if(alike(s,shown)&&!!s.current===!!shown.current&&title.firstChild){shown=s;clearTimeout(swapTimer);title.classList.remove('swap');line.classList.remove('swap');fill();return}
    clearTimeout(swapTimer);title.classList.add('swap');line.classList.add('swap');
    swapTimer=setTimeout(function(){set(s);title.classList.remove('swap');line.classList.remove('swap');H.trackLine()},140)}

  /* The room, when nobody is choosing. With music: the cover and its song, wandering slowly through its own colors.
     Otherwise: pictures from the person's own choice, drifting, each named for a moment. Nothing bright ever stays still. */
  function songRoom(s){var d=document.createElement('div');d.className='songs';d.innerHTML='<div class="float"><div class="cover"></div><div class="words"><b></b><span></span><div class="run"><i></i></div></div></div>';
    d.querySelector('b').textContent=s.title;d.querySelector('span').textContent=s.artist;d.querySelector('.words').style.fontFamily='"'+(TYPE[opt.type]||TYPE.Newsreader)[1]+'"';d.classList.toggle('long',s.title.length>22);
    ready(s.cover,function(i){d.querySelector('.cover').style.backgroundImage='url("'+s.cover+'")';d.insertBefore(softCopy(i,'50% 50%',8,.62),d.firstChild);d.classList.add('here')});
    var f=d.querySelector('.float');if(f.animate){floats=f.animate([[250,250],[430,330],[520,190],[330,96],[130,170],[140,350],[250,250]].map(function(p){return{transform:'translate('+p[0]+'px,'+p[1]+'px)',easing:'ease-in-out'}}),{duration:420000,iterations:Infinity})}return d}
  function pictureRoom(done){var a=Collection.next();fetchOne(pictureAt(a,1920));function fetchOne(url){var i=new Image();i.onload=function(){(i.decode?i.decode():Promise.resolve()).then(go,go)};i.onerror=function(){Collection.forget(a);setTimeout(function(){if(H.resting&&!H.asleep())pictureRoom(done)},2000)};function go(){var d=document.createElement('div'),l=H.layer(a,i),w=document.createElement('p');d.className='wall';w.innerHTML='<b></b> <span></span>';w.firstChild.textContent=a.title;w.lastChild.textContent=a.artist;d.appendChild(l);d.appendChild(w);done(d,l)}i.src=url}}
  function furnish(ms){clearTimeout(roomTimer);if(!H.resting||H.asleep())return;var s=cards.top;
    if(s&&s.song&&s.cover){roomFor=s;var old=floats;Motion.dissolve(room,songRoom(s),ms,function(){if(old)old.cancel()});dim();return}
    roomFor=null;if(floats){floats.cancel();floats=null}var mine=++turn;pictureRoom(function(d,l){if(mine!==turn||!H.resting||H.asleep()||roomFor)return;Motion.dissolve(room,d,room.firstChild?1600:ms);Motion.drift(l,1.06,60);roomTimer=setTimeout(function(){furnish(1600)},Math.max(1,H.options.rotate||5)*60000)})}
  function dim(){var p=Playing.now();room.classList.toggle('hush',!(p&&p.playing));if(!roomFor||!roomFor.current||!p||!p.length)return;var i=room.querySelector('.songs:last-child .run i');if(i){i.parentNode.style.opacity=1;i.style.transform='scaleX('+(p.at/p.length).toFixed(4)+')'}}
  function vacate(){turn++;clearTimeout(roomTimer);if(floats){floats.cancel();floats=null}roomFor=null;room.innerHTML=''}

  function arrange(how){var r=H.row(),st=H.stage().classList;if(H.resting&&!H.settled)return;
    if(r&&!H.resting)paintStill();st.toggle('lifted',r>0&&!H.resting);still.style.opacity=r&&!H.resting?1:0;var c=H.current();st.toggle('player',!!(c&&(c.deck||c.lead))&&!H.resting);
    Motion.to(page,0,how||'page','y');if(!how)grid.climb()}
  /* What was on top stays where it is while the apps climb over it, and falls out of focus, as the picture does in Sfumato. A live blur
     of all that is too much for a television, so a small soft still of it is painted beforehand, while the remote is quiet, and the
     two change places. */
  var stale=true,painting,covers={};
  function paintStill(){if(!stale||!behind)return;stale=false;still.innerHTML='';still.appendChild(softStill(still,under,behind,'.sleeve i,.sleeve .plate,.sleeve svg,.title span,.line span,.line em,.title-row,.before .plate,.before svg,.before p span,.before p em',5,covers,.42))}
  // The ground again, as backdrop() lays it, for the still to stand on.
  function under(x,W,H,glyph){var last=ground.lastChild,s=shown,q=function(e){return+getComputedStyle(e).opacity};x.fillStyle='#08080a';x.fillRect(0,0,W,H);if(!last||!s||s.none)return;
    function fade(x1,y1,stops){var g=x.createLinearGradient(x1?0:0,x1?0:H,x1?W:0,0);stops.forEach(function(c){g.addColorStop(c[0],'rgba(8,8,10,'+c[1]+')')});x.fillStyle=g;x.fillRect(0,0,W,H)}
    if(s.song){var c=last.querySelector('canvas');if(c){x.globalAlpha=q(c);x.drawImage(c,W*.38,0,W*.62,H);x.globalAlpha=1}fade(1,0,[[0,1],[.38,1],[.66,.55],[1,.25]]);fade(0,1,[[0,1],[.12,1],[.6,0]]);return}
    var c0=hue(s).join(','),g=x.createRadialGradient(0,0,0,0,0,1);x.save();x.translate(W*.82,H*.34);x.scale(1500/1920*W,1100/1080*H);[[0,.26],[.46,.09],[.78,0]].forEach(function(c){g.addColorStop(c[0],'rgba('+c0+','+c[1]+')')});x.fillStyle=g;x.fillRect(-2,-2,4,4);x.restore();
    var m=last.querySelector('.huge svg');if(m){x.globalAlpha=q(m.parentNode);glyph(m);x.globalAlpha=1}fade(1,0,[[0,1],[.3,1],[.74,0]]);fade(0,1,[[0,1],[.14,1],[.58,0]])}
  function changed(){stale=true;clearTimeout(painting);painting=setTimeout(function(){H.quietly(function(){if(H.name==='listening'&&!H.asleep()&&!H.resting)paintStill()})},900)}
  function cover(url){if(!url||covers[url])return;var i=new Image();i.onload=function(){covers[url]=i;changed()};i.src=url}
  function turnTo(on){clearTimeout(moveTimer);if(on){furnish(700);return}
    // Coming back, the title and the rows rise into place together.
    if(H.settled)Motion.still(function(){Motion.to(page,44,'page','y')});H.settled=false;arrange('arrive');moveTimer=setTimeout(vacate,360)}
  // Fills the row of earlier sources, and puts the newest on top.
  function deal(){var h=history();cards.top=h[0]||NOTHING;var st=H.stage().classList,few=h.length<2;if(few!==st.contains('few')){st.toggle('few',few);H.measure()}st.toggle('fresh',!h.length);
    function app(s){return{id:s.id,name:s.name,plate:s.plate,ink:s.app?s.app.ink:s.ink,like:s.app||undefined,ready:!!(s.app&&s.app.ready),ratio:s.app&&s.app.ratio,optical:s.app&&s.app.optical}}
    cards.forEach(function(c,i){var s=h[i+1],was=c.was;c.off=!s;c.el.parentNode.style.visibility=s?'':'hidden';if(!s)return;c.was=s;c.source=s.device;c.app=app(s);c.resume=s.resume;var p=c.el.nextSibling,name=s.song?s.title:s.name;c.el.setAttribute('aria-label',s.song?s.title+' by '+s.artist:s.name);
      if(!alike(s,was)||!c.el.firstChild){c.el.innerHTML='<span class="plate" style="background:'+lift(s.plate)+'">'+(s.song&&s.cover?'':sign(s,64,'brand'))+'</span>';if(s.song&&s.cover){var f=c.el.firstChild;f.classList.add('covered');f.style.backgroundImage='url("'+s.cover+'")';if(s.app)f.innerHTML='<em>'+sign(s,30,'#fff')+'</em>'}}
      p.innerHTML='<span></span><em></em>';p.firstChild.textContent=name;p.lastChild.textContent=s.song?s.artist:when(s.at)});
    var had=covers;covers={};h.slice(0,5).forEach(function(s){if(s.cover){if(had[s.cover])covers[s.cover]=had[s.cover];else cover(s.cover)}});changed();
    var t=cards.top;lead.item.off=!!t.none;if(!t.none){lead.item.app=app(t);lead.item.resume=t.resume;lead.item.source=t.device;lead.setAttribute('aria-label',(t.song?'Go back to '+t.title:'Open '+t.name))}
    var p=t.current&&Playing.now(),can=!!(p&&p.canControl);H.items().forEach(function(x){if(x.deck)x.off=!can});st.toggle('plays',can);var c=H.current();if(c&&c.off&&(c.deck||c.recent))H.focus(lead.item.off?H.directions.listening.first:lead.item)}

  H.directions.listening={
    name:'Encore',grow:1.06,idle:15,
    dials:{
     'Where you were':[['title size',80,56,160,2,function(x){opt.size=x}],['type','Hanken Grotesk',Object.keys(TYPE),function(x){opt.type=x}],['unplayed light',.7,.08,.9,.01,'unplayed']],
     'Behind it':[['huge mark',.1,0,.4,.01,'huge'],['cover',.6,0,1,.01,'cover'],['open ms',900,300,2400,50,function(x){opt.open=x;H.css('open',x+'ms')}]],
     'Tiles':[['app size',60,40,80,1,function(x){opt.mark=x}],['corners',20,0,50,1,'radius','px']]},
    start:function(){
      shown=null;floats=roomFor=null;cards=[];stale=true;covers={};
      ground=H.el('ground fill');H.el('time',H.time);var status=H.el('status');
      page=H.el('page','<div class="behind"><div class="top"><button class="lead"><div class="sleeve"></div></button><div class="hero"><div class="title"></div><div class="line"></div><div class="deck"></div></div></div><div class="past"><div class="band title-row">Before that'+(Platform.sample?'<small>Sample history</small>':'')+'</div><div class="band before"></div></div></div>');still=H.el('still fill');
      function get(s){return page.querySelector(s)}
      sleeve=get('.sleeve');hero=get('.hero');title=get('.title');line=get('.line');deck=get('.deck');before=get('.before');behind=get('.behind');
      function add(parent,name,html,info){var b=document.createElement('button');b.setAttribute('aria-label',name);b.innerHTML=html;parent.appendChild(b);return H.add(b,info)}
      room=H.el('room fill');var first=['Inputs','Settings'].map(function(n){return add(status,n,H.icon(n,30),{grow:1.12})})[0];H.playingLine(status,first);
      lead=get('.lead');lead.item=H.add(lead,{lead:true,quick:true,grow:1.03,app:{id:'',name:''}});
      add(deck,'Previous',solid('prev'),{deck:true,grow:1.12,ok:function(){Playing.skip(-1)}});
      play=(this.play=add(deck,'Play or pause',solid('pause'),{deck:true,grow:1.12,ok:Playing.toggle})).el;
      add(deck,'Next',solid('next'),{deck:true,grow:1.12,ok:function(){Playing.skip(1)}});
      for(var i=0;i<4;i++){var r=H.el('recent','',before),c=add(r,'',''  ,{recent:true,quick:true});r.appendChild(document.createElement('p'));cards.push(c)}
      grid=H.grid({climbs:true,columns:6,left:96,width:1728,top:function(){return 856},height:function(){return 140},gap:function(){return 28},
        face:function(a){return'<span class="quiet">'+mark(a,opt.mark,'#fff')+'</span><span class="lit" style="background:'+lift(a.plate)+'">'+mark(a,opt.mark,'brand')+'</span>'}});
      deal();timer=setInterval(function(){if(H.asleep())return;if(H.resting){if(Math.floor(Date.now()/1000)%5===0)dim()}else fill()},1000);
      // The letters are measured, so measure again once the real font arrives.
      if(document.fonts)document.fonts.ready.then(function(){if(shown&&H.name==='listening')set(shown,true)})},
    stop:function(){clearInterval(timer);clearTimeout(swapTimer);clearTimeout(moveTimer);clearTimeout(roomTimer);clearTimeout(painting);covers={};if(floats)floats.cancel();floats=null},
    // Moving about never changes what is on top. Only something starting, stopping or being opened does.
    focus:function(){if(!shown)set(cards.top);arrange()},
    // Up from the row goes to the thing itself, where OK picks it up again.
    key:function(k,dir){var i=H.current();if(dir==='Up'&&i.recent&&!lead.item.off){H.focus(lead.item);return true}return false},
    playingShown:function(p){return!!(shown&&shown.current&&Playing.same(shown,p))},
    playing:function(){var was=cards.top;deal();if(H.resting){if(!alike(was,cards.top)||!!(roomFor)!==!!(cards.top.song&&cards.top.cover))furnish(1800);else{roomFor=roomFor&&cards.top;dim()}return}show(cards.top);fill();H.trackLine()},
    // The live picture of a device can sit at the top, among the ones before, or on its tile with the apps.
    window:function(){if(Platform.sample||H.row()||!shown)return null;var c=H.current(),l=[];if(shown.device)l.push({id:shown.id,el:sleeve,live:shown.live,chosen:c===lead.item});
      cards.forEach(function(x){if(!x.off&&x.was&&x.was.device)l.push({id:x.was.id,el:x.el,live:x.was.live,chosen:c===x})});return H.spot(l.concat(H.devicePlaces()))},
    home:function(){show(cards.top)},
    used:function(){sleeve.classList.remove('live');deal();H.measure();show(cards.top);fill();H.watch()},
    rest:turnTo,soon:function(){if(cards.top&&cards.top.cover)new Image().src=cards.top.cover},asleep:function(){vacate()},awake:function(){deal();if(H.resting)furnish(1)},settled:function(){arrange()},
    turn:function(by){if(!roomFor)furnish(700);else if(cards.top&&cards.top.current)Playing.skip(by)},turns:function(){return!roomFor},
    layout:function(){deal();set(cards.top);arrange()}
  };
})();
