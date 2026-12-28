/* The themes' Platform, on an LG television. Loaded before platform.js, whose stand-in then steps aside.
   Everything webOS lives here and in tv-shell.js; the contract is at the top of platform.js. */
window.TV=(function(){
  'use strict';
  var system=window.webOSSystem||window.PalmSystem,ME=(location.pathname.match(/com\.local\.[a-z]+/)||['com.local.galleryhome'])[0],bridges={},heard={apps:[],inputs:[]};
  function call(uri,data,done){if(!window.PalmServiceBridge)return;var b=bridges[uri]=new PalmServiceBridge();
    b.onservicecallback=function(r){var j=null;try{j=JSON.parse(r)}catch(e){}if(done)done(j)};b.call('luna://'+uri,JSON.stringify(data))}
  function read(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
  function keep(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
  function same(a,b){return JSON.stringify(a)===JSON.stringify(b)}
  function tell(k){heard[k].forEach(function(f){f()})}

  /* Apps and what was used last. Home may not ask webOS for either; the Home Helper hands them over. */
  function list(v){return Array.isArray(v)&&v.length&&v.every(function(x){return Array.isArray(x)&&typeof x[0]==='string'&&typeof x[1]==='string'})?v:null}
  var apps=list(read('apps'))||[],used=read('gallery-home-used');if(!used||typeof used!=='object'||Array.isArray(used))used={};
  function setApps(v){v=list(v);if(!v||same(v,apps))return;apps=v;keep('apps',v);tell('apps')}
  function setRecent(v){if(!Array.isArray(v))return;v.forEach(function(x){if(Array.isArray(x)&&typeof x[0]==='string'&&isFinite(x[1])&&!(used[x[0]]>=x[1]))used[x[0]]=x[1]});keep('gallery-home-used',used)}
  function use(id){used[id]=Date.now();keep('gallery-home-used',used)}
  // Only things to watch, play or listen to: a tool is nothing to go back to.
  var TOOLS=/^com\.palmdts\.devmode$|^com\.local\.|^com\.palm\.app\.|^amazon\.alexa|^com\.webos\.app\.(?!hdmi|livetv|lgchannels|mediadiscovery)/;
  // Songs stand in for the music app itself, which is only named when there are none.
  function recent(){var ago=Date.now()+60000,songs=Spotify.past().map(function(x){return Object.assign({},x)}),app=used[Spotify.app];if(songs.length&&app>songs[0].at&&app<ago)songs[0].at=app;
    return songs.concat(Object.keys(used).map(function(id){var d=inputs.filter(function(i){return i.id===id})[0],a=apps.filter(function(x){return x[0]===id})[0];return{id:id,name:d?d.name:a?(APPS.filter(function(k){return k.id===id})[0]||{}).name||a[1]:'',at:used[id]}}).filter(function(x){return x.name&&x.at<ago&&!TOOLS.test(x.id)&&!(songs.length&&x.id===Spotify.app)})).sort(function(a,b){return b.at-a.at})}

  /* Devices on the HDMI ports, those that are on first. */
  var inputs=(Array.isArray(read('inputs'))?read('inputs'):[]).filter(function(d){return d&&d.id&&d.name});
  call('com.webos.service.eim/getAllInputStatus',{subscribe:true},function(r){
    if(!r||!Array.isArray(r.devices))return;
    var found=r.devices.filter(function(v){return/^com\.webos\.app\.hdmi[1-4]$/.test(v.appId)&&v.connected}).map(function(v){
      var n=v.appId.slice(-1),cec=(v.subList||[]).filter(function(x){return x.osdName})[0];
      return{id:v.appId,port:'HDMI '+n,live:v.activate===true,name:cec?cec.osdName:(v.label||'HDMI '+n).replace(/ ?Game Console$/,'').replace(/^Switch ?(\d)$/,'Switch $1')}});
    found=found.filter(function(d){return d.live}).concat(found.filter(function(d){return!d.live}));
    if(same(found,inputs))return;inputs=found;keep('inputs',found);tell('inputs')});

  /* Music. The TV knows only that Spotify is playing; Spotify, once connected, knows the song. A song and its artist
     are shown, or nothing at all, never just the name of an app. */
  var sounds=false,listeners=[];
  call('com.webos.media/getForegroundAppInfo',{subscribe:true},function(r){
    if(!r||!Array.isArray(r.foregroundAppInfo))return;signal(r.foregroundAppInfo.filter(function(x){return x&&/^com\.webos\.app\.hdmi[1-4]$/.test(x.appId)})[0]);var on=r.foregroundAppInfo.some(function(x){return x&&x.appId===Spotify.app&&x.playState==='playing'});if(on===sounds)return;sounds=on;if(on)use(Spotify.app);if(!document.hidden)Spotify.look()});
  Spotify.listen(function(){listeners.forEach(function(f){f()})});

  /* An input with no signal. LG's input app then shows a still of its own, which the TV reports as a photo. Home, waiting
     out of sight, comes up instead, but not at once: the device may be waking, or changing its picture for a game. When the
     picture returns and nobody has touched the remote, Home makes way for it.
     Off (TV.takesOver) since 28 December: it can throw someone out of an input whose device is slow to wake. */
  var on=null,dark=false,darkTimer=0;
  function signal(x){
    var id=x?x.appId:null;if(id!==on){on=id;dark=false;clearTimeout(darkTimer)}if(!x)return;
    if(x.type!=='photo'){clearTimeout(darkTimer);if(dark){dark=false;if(TV.woken)TV.woken(id)}return}
    if(dark)return;dark=true;darkTimer=setTimeout(function(){if(TV.takesOver&&dark&&document.hidden)call('com.webos.applicationManager/launch',{id:ME,params:{over:true,under:on,asleep:true}},function(){})},12000)}

  /* The live picture. It is on the TV's one video plane, seen through a hole in this page that ignores radius and
     masks, so four chips of the wall round it off. A sleeping device is still "on", "connected" and "playing";
     only the TV's video output knows whether frames are coming, so the name stays until they do. */
  var output=null,shown=null,wait=0,chips=[0,1,2,3].map(function(){var c=document.createElement('canvas');c.className='chip';return c});
  call('com.webos.service.videooutput/getStatus',{subscribe:true},function(r){output=r&&(r.video||[])[0]||null;check()});
  function real(){return!!(shown&&output&&output.connected&&output.appId===ME&&output.contentType===shown.id.replace('com.webos.app.','')&&output.width>0&&output.frameRate>0&&!output.muted)}
  function check(){clearTimeout(wait);if(!shown)return;var s=shown,on=s.el.classList.contains('live');
    if(!real()){if(on)s.el.classList.remove('live');return}if(!on)wait=setTimeout(function(){if(shown===s&&real()){round(s);s.el.classList.add('live')}},250)}
  // What is open underneath takes the picture back at once from any other device, so only its own can be shown.
  // Off (TV.tiles) since 28 December: opening a port a second time, or letting go of it, seems to put a Switch to sleep
  // while someone is playing. It stays off until it is proven on the TV that no device ever notices.
  function shows(id){return!!TV.tiles&&(TV.under===id&&TV.over?'under':!TV.over)}
  // A little larger than its tile, because some devices leave a dark edge.
  function preview(id,el){
    stopPreview();if(!shows(id)||!/^(original|album|listening)$/.test(Home.name)||!/hdmi[1-4]$/.test(id))return;
    var box=document.createElement('div'),v=document.createElement('video'),src=document.createElement('source'),w=el.offsetWidth,h=el.offsetHeight,tall=Math.max(h,w*9/16)*1.050;
    box.className='hole';v.muted=true;v.setAttribute('muted','');v.setAttribute('autoplay','');v.style.cssText='position:absolute;left:'+(w-tall*16/9)/2+'px;top:'+(h-tall)/2+'px;width:'+tall*16/9+'px;height:'+tall+'px';
    src.type='service/webos-external';src.src='ext://hdmi:'+id.slice(-1);v.appendChild(src);box.appendChild(v);chips.forEach(function(c){box.appendChild(c)});
    shown={id:id,el:el,box:box,video:v};v.addEventListener('error',stopPreview,true);el.appendChild(box);check()}
  function stopPreview(){clearTimeout(wait);if(!shown)return;var s=shown;shown=null;s.el.classList.remove('live');
    try{s.video.pause();s.video.firstChild.removeAttribute('src');s.video.load()}catch(e){}if(s.box.parentNode)s.box.parentNode.removeChild(s.box)}
  function round(s){
    var walls=document.querySelectorAll('#stage .gallery .picture'),wall=walls[walls.length-1],url=wall&&/url\("(.*)"\)/.exec(wall.style.backgroundImage),b=s.el.getBoundingClientRect(),k=Home.scale||1,X0=b.left/k,Y0=b.top/k,w=s.el.offsetWidth,h=s.el.offsetHeight,ground=document.querySelector('.listening .ground>div:last-child'),r=parseFloat(getComputedStyle(s.el).borderTopLeftRadius)||parseFloat(getComputedStyle(s.el.firstElementChild).borderTopLeftRadius)||14;
    function draw(im){if(shown!==s)return;
      if(im){var at=(wall.style.backgroundPosition||'50% 50%').split(' ').map(parseFloat),m=/matrix\(([\d.]+)/.exec(getComputedStyle(wall).transform),z=m?+m[1]:1,q=Math.max(1920/im.naturalWidth,1080/im.naturalHeight),ox=(1920-im.naturalWidth*q)*at[0]/100,oy=(1080-im.naturalHeight*q)*at[1]/100,o=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scrim'))||.55}
      chips.forEach(function(c,i){var right=i%2,low=i>1,cx=right?w-r:0,cy=low?h-r:0,g=c.getContext('2d');c.width=c.height=Math.round(r*2);c.style.cssText='left:'+cx+'px;top:'+cy+'px;width:'+r+'px;height:'+r+'px';g.setTransform(2,0,0,2,0,0);
        if(im){g.drawImage(im,(960+(X0+cx-960)/z-ox)/q,(540+(Y0+cy-540)/z-oy)/q,r/z/q,r/z/q,0,0,r,r);var y=Y0+cy,s2=g.createLinearGradient(0,1080-y,0,-y);s2.addColorStop(0,'rgba(0,0,0,'+.92*o+')');s2.addColorStop(.24,'rgba(0,0,0,'+.42*o+')');s2.addColorStop(.48,'rgba(0,0,0,0)');g.fillStyle=s2}else g.fillStyle='#08080a';
        g.fillRect(0,0,r,r);g.globalCompositeOperation='destination-out';g.fillStyle='#000';g.beginPath();g.arc(right?0:r,low?0:r,r,0,7);g.fill()})}
    if(ground)return corners(s,ground,X0,Y0,w,h,r);if(!url)return draw(null);var i=new Image();i.onload=function(){draw(i)};i.onerror=function(){draw(null)};i.src=url[1]}
  // Encore has no picture on its wall but a ground in layers, so there each corner is a small window on a copy of it.
  function corners(s,ground,x,y,w,h,r){
    [].slice.call(s.box.querySelectorAll('.chip')).forEach(function(c){s.box.removeChild(c)});
    for(var i=0;i<4;i++){var c=document.createElement('div'),room=document.createElement('div'),copy=ground.cloneNode(true),left=i%2?w-r:0,top=i>1?h-r:0,mask='radial-gradient(circle at '+(i%2?0:r)+'px '+(i>1?0:r)+'px,transparent '+(r-.5)+'px,#000 '+(r+.5)+'px)';
      c.className='chip';c.style.cssText='overflow:hidden;left:'+left+'px;top:'+top+'px;width:'+r+'px;height:'+r+'px;-webkit-mask-image:'+mask;
      room.className='ground';room.style.cssText='position:absolute;width:1920px;height:1080px;left:'+-(x+left)+'px;top:'+-(y+top)+'px';copy.style.opacity=1;
      [].forEach.call(copy.querySelectorAll('canvas'),function(n,k){n.getContext('2d').drawImage(ground.querySelectorAll('canvas')[k],0,0)});
      room.appendChild(copy);c.appendChild(room);s.box.appendChild(c)}}

  /* Opening. The app's colour stays up until the Helper says the app is really in front (TV.opened, from the shell). */
  var opening=0,asked=0;
  function open(id,resume){var token=opening=asked=Date.now();stopPreview();TV.name();if(id===Spotify.app)Spotify.pick(resume);
    call('com.webos.applicationManager/launch',{id:id},function(r){
      // A busy TV can answer after Home has given up. The app is there all the same, so make way for it.
      if(opening!==token){if(!opening&&asked===token&&r&&r.returnValue===true&&!document.hidden){use(id);TV.leave()}return}if(!r||r.returnValue!==true){opening=0;return Home.failed()}
      use(id);document.title='opening:'+id;setTimeout(function(){if(opening===token)TV.leave()},TV.under===id?620:5000)});
    setTimeout(function(){if(opening===token&&document.title.indexOf('opening:')){opening=0;Home.failed()}},9000)}

  /* Names for devices carry their port. An app nobody has drawn a mark for is set in type, on a quiet plate. */
  var plain=window.mark;
  window.mark=function(app,size,tone){
    var safe=String(app.name).replace(/[<&"]/g,'');
    if(app.port)return'<span class="mark device" style="color:'+(tone==='brand'?'#fff':tone)+';font-size:'+Math.round(size*.4)+'px">'+safe+'<small>'+app.port+'</small></span>';
    return plain(app,size,tone)};

  window.Platform={
    apps:function(){return apps.map(function(x){return{id:x[0],name:x[1]}})},onApps:function(f){heard.apps.push(f)},
    inputs:function(){return inputs},onInputs:function(f){heard.inputs.push(f)},
    recent:recent,playing:Spotify.now,onPlaying:function(f){listeners.push(f)},toggle:Spotify.toggle,next:Spotify.next,previous:Spotify.previous,open:open,back:function(){TV.leave()},
    settings:function(){call('com.webos.applicationManager/launch',{id:'com.palm.app.settings'},function(r){if(r&&r.returnValue===true)setTimeout(function(){TV.leave()},620);else Home.say('LG settings did not open. Try again.')})},
    weather:function(){return Weather.now()},onWeather:function(f){Weather.listen(f)},
    // The TV tells an app its country, and keeps the postal code to itself.
    whereabouts:function(f){call('com.webos.settingsservice/getSystemSettings',{category:'option',keys:['smartServiceCountryCode2']},function(r){var c=r&&r.settings&&r.settings.smartServiceCountryCode2;f(/^[A-Z]{2}$/.test(c||'')?{country:c}:null)})},
    shows:shows,preview:preview,stopPreview:stopPreview};
  return{system:system,tiles:false,takesOver:false,inputName:function(id){return(inputs.filter(function(d){return d.id===id})[0]||{}).name},name:function(){},over:false,under:null,setApps:setApps,setRecent:setRecent,recent:recent,stopPreview:stopPreview,opening:function(){return!!opening},opened:function(){opening=asked=0;TV.name()}}
})();
