// The settings a person changes from the sofa, with the remote. Five areas on the left, their choices beside them,
// and the picture still showing, so every change is seen as it is made. The fine tuning stays in the web panel.
var Settings=(function(){
  'use strict';
  var root,left,right,open=false,after,area=0,row=-1,rows=[],areas;
  var css='#settings{position:absolute;top:0;left:0;width:1920px;height:1080px;z-index:20;font-family:"Geist","LG Smart UI",sans-serif;color:#fff;opacity:0;visibility:hidden;transition:opacity 200ms ease-out,visibility 0s 200ms}'+
    '#settings.on{opacity:1;visibility:visible;transition:opacity 200ms ease-out}'+
    '#settings .ground{position:absolute;top:calc(var(--by,0px)*-1);left:calc(var(--bx,0px)*-1);width:calc(1920px + 2*var(--bx,0px));height:calc(1080px + 2*var(--by,0px));background:linear-gradient(to right,rgba(8,9,11,.96),rgba(8,9,11,.93) 46%,rgba(8,9,11,.6) 64%,rgba(8,9,11,0) 88%)}'+
    '#settings h1{position:absolute;left:96px;top:90px;margin:0;font-size:34px;line-height:44px;font-weight:500}'+
    '#settings .areas{position:absolute;left:72px;top:196px;width:330px}#settings .rows{position:absolute;left:470px;top:196px;width:640px}'+
    '#settings .areas div,#settings .r{position:relative;display:flex;align-items:center;height:76px;margin-bottom:6px;padding:0 24px;border-radius:var(--radius,20px);font-size:30px;line-height:36px}'+
    '#settings .areas div{opacity:.6}#settings .areas .here{opacity:1}'+
    '#settings .f{background:#fff;color:#101113;opacity:1!important}'+
    '#settings .r small{display:block;font-size:22px;line-height:28px;opacity:.62}#settings .r .v{margin-left:auto;display:flex;align-items:center;opacity:.8}#settings .f .v{opacity:1}'+
    '#settings .r .v svg{margin:0 0 0 14px;opacity:0}#settings .r .v svg:first-child{margin:0 14px 0 0}#settings .r .v svg{width:10px;height:17px}#settings .r .v svg:last-child{position:absolute;right:7px;margin:0}#settings .rows{width:652px}#settings .r{width:640px}#settings .r.half,#settings .r.half:nth-child(even){width:314px;margin-right:12px}#settings .f .v svg{opacity:.7}'+
    '#settings .tall{height:92px}#settings .half{display:inline-flex;width:314px;margin-right:12px}#settings .half:nth-child(even){margin-right:0}'+
    '#settings .tick{margin-left:auto;width:30px;height:30px;border-radius:9px;border:2px solid currentColor;opacity:.5;display:flex;align-items:center;justify-content:center}#settings .yes .tick{opacity:1;background:currentColor}#settings .yes .tick svg{color:#101113}#settings .yes.f .tick svg{color:#fff}#settings .tick svg{display:none}#settings .yes .tick svg{display:block}'+
    '#settings p{margin:14px 24px 0;font-size:24px;line-height:32px;opacity:.6}';
  css+='.setting .now,.setting .controls,.setting .when,.setting .tools,.setting .time,.setting .status{opacity:0!important}.setting:not(.setting-apps) .grid,.setting .page{opacity:0!important}';
  css+='#settings .read{width:860px;padding:0 24px;margin-bottom:20px}#settings .read b{display:block;font-weight:400;font-size:28px;line-height:36px}#settings .read small{display:block;font-size:22px;line-height:29px;opacity:.62}';
  css+='#settings .typed{height:64px;padding:0 24px;font-size:46px;line-height:60px;font-weight:500;white-space:pre}#settings .typed i{display:inline-block;width:3px;height:44px;margin:0 0 -6px 5px;background:currentColor;opacity:.7}'+
    '#settings .keys{display:flex;flex-wrap:wrap;width:640px;margin:10px 0 18px}#settings .keys div{width:86px;height:58px;margin:0 5px 6px 0;border-radius:var(--radius,20px);display:flex;align-items:center;justify-content:center;font-size:28px;background:rgba(255,255,255,.07)}#settings .keys div.f{background:#fff}#settings .keys svg{fill:none;stroke:currentColor;stroke-width:2.400;stroke-linecap:round;stroke-linejoin:round}#settings .r b{font-weight:400}';
  var ARROW='<svg width="16" height="26" viewBox="0 0 16 26" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="',TICK='<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.500l4 4 8-9"/></svg>';
  function cap(s){return s.charAt(0).toUpperCase()+s.slice(1)}
  function nearest(list,x){var b=0;list.forEach(function(o,i){if(Math.abs(o[1]-x)<Math.abs(list[b][1]-x))b=i});return b}
  // A row that steps through named values.
  function steps(label,dial,list){return{label:label,value:function(){return list[at()][0]},turn:function(by){var i=Math.max(0,Math.min(list.length-1,at()+by));Tune.set(dial,list[i][1])}};
    function at(){var x=Tune.get(dial);if(typeof list[0][1]==='number')return nearest(list,x);for(var i=0;i<list.length;i++)if(list[i][1]===x)return i;return 0}}
  function build(){
    var n=Tune.names;areas=[{name:'Theme',rows:THEMES.list.map(function(t){return{label:t.name,line:t.line,on:function(){return t.id===Tune.theme},ok:function(){if(t.id===Tune.theme)return close();Tune.pick(t.id);close(true)}}})}];
    if(Tune.pictures&&!Home.directions[Tune.theme].own)areas.push({name:'Pictures',note:function(){var c=Collection.count();return c+(c===1?' picture':' pictures')+' to show'},rows:[
      steps('Show','source',[['Paintings','paintings'],['Both','mix'],['Photographs','photographs']]),
      steps('Mood','mood',[['Any','any'],['Bright','bright'],['Dusk','dusk'],['Dark','dark'],['Follow the day','time of day']]),
      steps('Order','order',[['Varied','varied'],['Shuffled','shuffled'],['In order','in order']])
      ].concat(Collection.names.map(function(s){return{label:cap(s),half:true,on:function(){return Tune.get(s)},ok:function(){Tune.set(s,!Tune.get(s))}}}))});
    areas.push({name:'Apps',note:function(){return'Hold OK on an app to move or hide it.'},rows:(Tune.get('height')!==undefined?[steps('Size',n.height,[['Small',124],['Medium',150],['Large',180]]),steps('Position',n.raise,[['Low',0],['A little higher',40],['Higher',90],['Highest',150]])]:[]).concat([
      {label:'Hidden apps',line:Apps.hidden().length?Apps.hidden().map(function(id){return Apps.by(id).name}).slice(0,4).join(', ')+(Apps.hidden().length>4?' and more':''):'None',ok:function(){if(!Apps.hidden().length)return;close();Home.bringBack()}},
      {label:'Put apps back in order',line:'The order they started in',ok:function(){Apps.reset();close();Home.rearrange();Home.say('Apps are back in their first order.')}}])});
    if(Tune.theme==='pleinair'||Tune.theme==='almanac')areas.push({name:'Place',rows:town().concat(PLACES.filter(function(p){return!p.town}).map(function(p){return{label:p.name,half:true,on:function(){return Weather.place()===p},ok:function(){Tune.set('place',p.name)}}}))});
    if(Tune.theme==='pleinair')areas.push({name:'Clouds',rows:Weather.choices.map(function(c){return{label:cap(c),line:{'lighter':'Follows the weather, with more open sky','as reported':'Just as cloudy as it really is','clear skies':'Always the sun, Moon and stars'}[c],on:function(){return Weather.clouds()===c},ok:function(){Weather.setClouds(c)}}})});
    if(Tune.theme==='almanac')areas.push({name:'Words',rows:Home.directions.almanac.voices().names.map(function(n){return{label:cap(n),line:{'field notes':'What the season is doing','few words':'As little as possible','a note to you':'A small suggestion','dry':'With a straight face'}[n],on:function(){return Home.directions.almanac.voices().now===n},ok:function(){Home.directions.almanac.voices().speak(n)}}})});
    areas.push({name:'Weather',rows:['F','C'].map(function(u){return{label:u==='F'?'Fahrenheit':'Celsius',on:function(){return Weather.unit()===u},ok:function(){Weather.setUnit(u)}}})});
    areas.push({name:'Quiet',rows:[{label:'Show what is playing',on:Playing.shown,ok:function(){Playing.show(!Playing.shown())}},steps('Hide the apps after',n.idle,[['10 seconds',10],['20 seconds',20],['45 seconds',45],['2 minutes',120]])].concat(Tune.pictures?[steps('New picture every',n.rotate,[['5 minutes',5],['10 minutes',10],['30 minutes',30],['Hour',60],['2 hours',120]])]:[])});
    areas.push({name:'TV settings',rows:[{label:'Open LG settings',line:'Picture, sound, network',ok:function(){close();Platform.settings()}}]});
    // What Home is built on, and whose it is. Only to be read.
    areas.push({name:'Credits',rows:[],read:[
      ['Weather','Data by Open-Meteo.com, or based on data from MET Norway, both CC BY 4.0'],
      ['Finding your town','Open-Meteo with place names from GeoNames, CC BY 4.0, and GeoJS'],
      ['Stars, planets, Earth','Yale Bright Star Catalogue, NASA. Clouds from NOAA’s GOES'],
      ['Hills and mountains','Copernicus DEM GLO-90 through Open-Meteo. Mapzen Terrain Tiles: 3DEP, GMTED2010 and SRTM courtesy of the U.S. Geological Survey, ETOPO1 from NOAA'],
      ['Pictures','From Wikimedia Commons, each named when it is shown'],
      ['Typefaces','Geist, Newsreader, Hanken Grotesk and Instrument Serif, SIL Open Font License'],
      ['The Home button','Built on Clean Your TV by Razdva122, MIT License, copyright 2026 Gathin and OmkarK97'],
      ['App names and logos','Belong to their owners, who have not endorsed this']]})}
  // The person's own town, and the way to change it.
  function town(){var t=Town.own();var near=t&&(t.how==='line'||t.how==='clock');return(t?[{label:(near?'Near ':'')+t.name,line:t.how==='line'?'Going by your internet connection':t.how==='clock'?'Going by the time on this TV':t.region,on:function(){return Weather.place()===t},ok:function(){Tune.set('place',t.name)}}]:[]).concat([{label:near?'Choose your exact town':t?'Change your town':'Find your town',line:t?'It stays on this device':'So the light is your own',ok:type}])}

  /* Finding a town with a remote. An alphabet seven letters wide, and what it has found so far beneath it. Three or four letters are
     nearly always enough. A real keyboard works too. */
  var typing=null,KEYS='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').concat([' ','<']),searching;
  function type(){typing={text:'',at:0,found:[],said:'Type the first letters of your town.'};draw()}
  function letter(c){if(c==='<')typing.text=typing.text.slice(0,-1);else if(typing.text.length<24&&!(c===' '&&!typing.text))typing.text+=typing.text&&typing.text.slice(-1)!==' '?c.toLowerCase():c;
    var t=typing;clearTimeout(searching);if(t.text.trim().length<2){t.found=[];t.said='Type the first letters of your town.';if(t.at>27)t.at=0;return draw()}
    searching=setTimeout(function(){Town.find(t.text,function(l){if(typing!==t||!open)return;t.found=l||[];t.said=l?l.length?'':'No town begins that way.':'No answer. Is the television online?';if(t.at>=28+t.found.length)t.at=t.found.length?27+t.found.length:21;draw()})},260);draw()}
  function settle(t){var p=Town.choose(t);typing=null;Weather.forget(p.name);build();area=areas.map(function(a){return a.name}).indexOf('Place');row=0;if(Weather.place()===p)Home.refresh();Tune.set('place',p.name);rows=areas[area].rows;row=Math.max(0,rows.map(function(r){return!!(r.on&&r.on())}).indexOf(true));draw()}
  function spell(){var t=typing;right.innerHTML='<div class="typed"></div><div class="keys"></div>';right.firstChild.textContent=t.text||' ';right.firstChild.appendChild(document.createElement('i'));
    KEYS.forEach(function(c,i){var b=document.createElement('div');b.className=(i===t.at?'f':'')+(c.length&&/[ <]/.test(c)?' wide':'');b.innerHTML=c===' '?'<svg width="30" height="14" viewBox="0 0 30 14"><path d="M2 3v8h26V3"/></svg>':c==='<'?'<svg width="32" height="24" viewBox="0 0 32 24"><path d="M10 3h18v18H10l-8-9zM15 8.500l7 7M22 8.500l-7 7"/></svg>':c;b.setAttribute('aria-label',c===' '?'Space':c==='<'?'Delete':c);b.onclick=function(){t.at=i;letter(c)};right.lastChild.appendChild(b)});
    t.found.forEach(function(p,i){var d=document.createElement('div');d.className='r tall'+(i+28===t.at?' f':'');d.innerHTML='<span><b></b><small></small></span>';d.querySelector('b').textContent=p.name;d.querySelector('small').textContent=p.region;d.onclick=function(){settle(p)};right.appendChild(d)});
    if(t.said){var p=document.createElement('p');p.textContent=t.said;right.appendChild(p)}}
  function reach(k){var t=typing,a=t.at,n=t.found.length;
    if(k==='Enter')return a<28?letter(KEYS[a]):settle(t.found[a-28]);
    if(a>=28){if(k==='ArrowUp')t.at=a===28?21:a-1;else if(k==='ArrowDown')t.at=Math.min(27+n,a+1);else if(k==='ArrowLeft')typing=null}
    else if(k==='ArrowLeft'){if(a%7)t.at--;else typing=null}else if(k==='ArrowRight'){if(a%7<6)t.at++}
    else if(k==='ArrowUp'){if(a>6)t.at-=7}else if(a<21)t.at+=7;else if(n)t.at=28;
    draw()}
  function stage(){return document.getElementById('stage').classList}
  function draw(){stage().toggle('setting-apps',areas[area].name==='Apps');
    left.innerHTML=areas.map(function(a,i){return'<div class="'+(i===area?'here':'')+(row<0&&i===area?' f':'')+'">'+a.name+'</div>'}).join('');
    rows=areas[area].rows;right.innerHTML='';if(typing){left.children[area].className='here';return spell()}
    rows.forEach(function(r,i){var d=document.createElement('div'),on=r.on&&r.on();d.className='r'+(r.line?' tall':'')+(r.half?' half':'')+(i===row?' f':'')+(on?' yes':'');
      d.innerHTML='<span>'+r.label+(r.line?'<small>'+r.line+'</small>':'')+'</span>'+(r.turn?'<span class="v">'+ARROW+'M13 3L3 13l10 10"/></svg>'+r.value()+ARROW+'M3 3l10 10L3 23"/></svg></span>':r.on?'<span class="tick">'+TICK+'</span>':'');
      d.onclick=function(){row=i;act(r,1)};right.appendChild(d)});
    [].forEach.call(left.children,function(d,i){d.onclick=function(){typing=null;area=i;row=-1;draw()}});
    if(areas[area].read)areas[area].read.forEach(function(c){var d=document.createElement('div');d.className='read';d.innerHTML='<b></b><small></small>';d.firstChild.textContent=c[0];d.lastChild.textContent=c[1];right.appendChild(d)});
    if(areas[area].note){var p=document.createElement('p');p.textContent=areas[area].note();right.appendChild(p)}}
  function act(r,by){if(r.turn)r.turn(by);else if(r.ok)r.ok();if(open)draw()}
  function close(quiet){open=false;typing=null;stage().remove('setting','setting-apps');root.classList.remove('on');if(!quiet&&after)after()}
  function show(done){if(!root){var s=document.createElement('style');s.textContent=css;document.head.appendChild(s)}
    // The stage is rebuilt when the theme changes, so the sheet is made again if it has gone.
    if(!root||!root.isConnected){root=document.createElement('div');root.id='settings';root.innerHTML='<div class="ground"></div><h1>Settings</h1><div class="areas"></div><div class="rows"></div>';document.getElementById('stage').appendChild(root);left=root.querySelector('.areas');right=root.querySelector('.rows')}
    after=done;build();area=0;row=-1;draw();void root.offsetWidth;open=true;stage().add('setting');root.classList.add('on')}
  // Two columns of halves behave as a grid; everything else is one list.
  function move(k){var r=rows[row],half=r&&r.half,first=0;while(first<rows.length&&!rows[first].half)first++;
    if(row<0){if(k==='ArrowDown')area=Math.min(areas.length-1,area+1);else if(k==='ArrowUp')area=Math.max(0,area-1);else if(k==='ArrowRight'||k==='Enter'){if(!rows.length)return;row=0;if(area===0)rows.forEach(function(x,i){if(x.on())row=i})}else if(k==='ArrowLeft')return;return draw()}
    if(k==='Enter')return act(r,1);
    if(k==='ArrowDown'){if(half)row=row+2<rows.length?row+2:row;else row=Math.min(rows.length-1,row+1);return draw()}
    if(k==='ArrowUp'){if(half)row=row-2>=first?row-2:first-1;else row=Math.max(0,row-1);return draw()}
    var by=k==='ArrowRight'?1:-1;
    if(half){if(by>0&&(row-first)%2===0&&row+1<rows.length)row++;else if(by<0){if((row-first)%2)row--;else row=-1}return draw()}
    if(r.turn){var was=r.value();r.turn(by);if(by<0&&r.value()===was)row=-1;return draw()}
    if(by<0){row=-1;draw()}}
  document.addEventListener('keydown',function(e){if(!open||e.target.closest&&e.target.closest('#dials'))return;var k=e.keyCode===461?'Escape':e.key;
    if(typing&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&/^[a-z \u00c0-\u024f'-]$/i.test(k)){e.preventDefault();e.stopImmediatePropagation();return letter(k.toUpperCase())}
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Escape','Backspace'].indexOf(k)<0)return;e.preventDefault();e.stopImmediatePropagation();
    if(typing){if(k==='Escape'||k==='Backspace'&&!typing.text){typing=null;return draw()}if(k==='Backspace')return letter('<');return reach(k)}
    if(k==='Escape'||k==='Backspace'){if(row>=0){row=-1;return draw()}return close()}move(k)},true);
  return{open:show,close:close,isOpen:function(){return open}}
})();
