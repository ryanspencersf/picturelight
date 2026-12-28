// Album. Salon, with the family's own photos on the wall and the month each was taken for its label. They come from the
// Home Helper (album-photos.js) and from tools/photos.py. This file is also the screen that lets a phone add to them.
(function(){
  'use strict';
  var H=window.Home,P=AlbumPhotos,salon=H.directions.original,line=null,retry=0,tries=0,busy=false,again=false;
  var css=document.createElement('style');css.textContent='.album .invite{left:96px;bottom:286px;font:400 30px/40px "Geist","LG Smart UI",sans-serif;opacity:0;transition:opacity 300ms}.album .invite.on{opacity:.92}.album.resting .invite.on,.album.setting .invite.on{opacity:0}'+
    '#album-door{position:absolute;top:0;left:0;width:1920px;height:1080px;z-index:21;color:#fff;font-family:"Geist","LG Smart UI",sans-serif;opacity:0;transition:opacity 200ms ease-out}#album-door.on{opacity:1}'+
    '#album-door .ground{position:absolute;top:calc(var(--by,0px)*-1);left:calc(var(--bx,0px)*-1);width:calc(1920px + 2*var(--bx,0px));height:calc(1080px + 2*var(--by,0px));background:#0a0b0d}'+
    '#album-door h1{position:absolute;left:96px;top:90px;margin:0;font-size:34px;line-height:44px;font-weight:500}'+
    '#album-door .qr{position:absolute;left:96px;top:276px;width:528px;height:528px;background:#fff;border-radius:20px;overflow:hidden}#album-door .qr svg{display:block;width:528px;height:528px}'+
    '#album-door .say{position:absolute;left:720px;top:276px;width:1060px}#album-door p{margin:0;font-size:28px;line-height:40px;color:rgba(255,255,255,.66)}'+
    '#album-door .lead{font-size:44px;line-height:56px;color:#fff;margin:0 0 14px}#album-door .or{margin-top:72px}#album-door .where{margin-top:8px;font-size:40px;line-height:52px;color:#fff}#album-door .code{margin-top:8px;font-size:72px;line-height:88px;font-weight:500;color:#fff;letter-spacing:.14em}'+
    '#album-door .state{position:absolute;left:96px;top:900px;width:1700px;font-size:30px;line-height:40px;color:#fff}#album-door .state span{color:rgba(255,255,255,.66)}'+
    '#album-door.plain .qr,#album-door.plain .say{display:none}#album-door.plain .state{top:276px;font-size:40px;line-height:56px;width:1200px}';
  document.head.appendChild(css);

  function own(){return ART.some(function(a){return a.own&&!a.broken})}
  function invite(){if(line)line.classList.toggle('on',!own())}
  H.directions.album=Object.assign({},salon,{name:'Album',own:true,
    start:function(){H.stage().classList.add('original');salon.start.apply(this,arguments);line=H.el('invite','Your own photographs hang here once you add them from a phone, in Settings.')},
    stop:function(){line=null;if(salon.stop)salon.stop()},
    picture:function(){invite();return salon.picture.apply(this,arguments)},
    // Settings asks a theme for any choices of its own.
    areas:function(){return[{name:'Photos',note:function(){var n=P.count();return n?n+(n===1?' photo':' photos'):'No photos yet'},rows:[{label:'Add or remove photos',line:'From a phone on the same Wi-Fi',ok:open}]}]}});
  THEMES.list.splice(1,0,{id:'album',name:'Album',line:'Your own photographs'});

  function ask(method,what,ms){var stop=new AbortController(),t=setTimeout(function(){stop.abort()},ms||5000);return fetch(P.base()+what,{method:method,signal:stop.signal}).then(function(r){if(!r.ok)throw Error(r.status);return r.json()}).then(function(x){clearTimeout(t);return x},function(e){clearTimeout(t);throw e})}
  function hung(changed){if(!changed)return;if(H.name==='album'){invite();if(!document.hidden||own())H.rechoose()}}
  // The list as it is now. If the helper does not answer, twice, its photos step aside until it does.
  function look(){if(!P.base())return;if(busy){again=true;return}busy=true;clearTimeout(retry);
    ask('GET','list').then(function(x){if(!Array.isArray(x.photos))throw Error('no list');return x}).then(function(x){tries=0;hung(P.set(x.photos))},function(){if(++tries===2)hung(P.away());retry=setTimeout(look,tries<3?1500:30000)}).then(function(){busy=false;if(again){again=false;look()}})}
  document.addEventListener('visibilitychange',function(){if(!document.hidden)look();else shut()});

  /* The screen with the code. The helper opens its door when this appears, and closes it when this goes or falls silent. */
  var door=null,beat=0,seen='',rev,turn=0;
  function open(){
    if(door)return;door=document.createElement('div');door.id='album-door';door.className='plain';
    door.innerHTML='<div class="ground"></div><h1>Add or remove photos</h1><div class="qr"></div><div class="say"><p class="lead">Point a phone’s camera at the code.</p><p>The phone needs to be on the same Wi-Fi as this TV.</p><p class="or">Or open this address on a phone or computer</p><p class="where"></p><p class="or" style="margin-top:28px">and type</p><p class="code"></p></div><p class="state" role="status"></p>';
    H.stage().appendChild(door);void door.offsetWidth;door.classList.add('on');seen='';rev=undefined;var mine=++turn;
    if(!P.base())return tell('Photos can be added once the Home Helper is running. Press Back to return.');
    tell('');ask('POST','open',12000).then(function(x){if(mine!==turn)return ask('POST','close');draw(x);if(door&&x.open)pulse()},function(){if(mine===turn)tell('The Home Helper did not answer. Press Back, then try again.')})}
  function tell(text){door.classList.add('plain');door.querySelector('.state').textContent=text}
  function pulse(){clearTimeout(beat);var mine=turn;beat=setTimeout(function(){ask('POST','beat').then(function(x){if(mine!==turn||!door)return;if(!x.open)return shut();draw(x);pulse()},function(){if(mine===turn&&door)pulse()})},2000)}
  function draw(x){if(!door)return;
    if(!x.open)return tell(x.error==='no-network'?'This TV is not on a home network. Connect it to Wi-Fi or a cable, then try again.':'The TV could not open its photo page. Press Back, then try again.');
    if(x.code+x.host!==seen){seen=x.code+x.host;door.querySelector('.qr').innerHTML=QR.svg(x.url+'#'+x.code);door.querySelector('.where').textContent=x.host;door.querySelector('.code').textContent=x.code.slice(0,3)+' '+x.code.slice(3)}
    door.classList.remove('plain');
    var n=x.added,s=n+(n===1?' photo':' photos')+' added';
    door.querySelector('.state').innerHTML=x.left?'<b style="font-weight:400">'+s+', '+x.left+' to go.</b>':n?'<b style="font-weight:400">'+s+'.</b> <span>Press Back when you are finished.</span>':x.phones?'<b style="font-weight:400">'+(x.phones===1?'A phone is':x.phones+' phones are')+' connected.</b> <span>Press Back when you are finished.</span>':'<span>The code works only while this screen is showing. Press Back to close it.</span>';
    if(rev!==undefined&&x.rev!==rev&&!x.left||rev===undefined&&x.rev!==undefined)look();if(!x.left||rev===undefined)rev=x.rev}
  function shut(){if(!door)return;var d=door;door=null;turn++;clearTimeout(beat);d.classList.remove('on');setTimeout(function(){d.remove()},220);if(P.base())ask('POST','close').catch(function(){}).then(look)}
  // Settings can be closed from outside, by the Home button or the screensaver. The code goes with it.
  var close=Settings.close;Settings.close=function(){shut();return close.apply(this,arguments)};
  window.addEventListener('keydown',function(e){if(!door)return;e.preventDefault();e.stopImmediatePropagation();if(!e.repeat&&(e.keyCode===461||e.key==='Escape'||e.key==='Backspace'))shut()},true);

  window.Album={at:function(p){if(P.at(p)){tries=0;look()}},look:look,open:open,close:shut,isOpen:function(){return!!door}};
  look();
})();
