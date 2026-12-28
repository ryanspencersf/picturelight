// The tuning panel: the dials that matter for the current direction, remembered per direction.
// ?theme=original|sfumato|listening|pleinair picks one, and any dial can follow it: ?theme=sfumato&blur=9 opens that look.
// ?clean hides the panel, T shows or hides it, 1 to 5 switch theme, K shows the keys being pressed (or ?keys).
(function(){
  'use strict';
  var H=window.Home,panel=document.getElementById('dials'),KEY='gallery-home-v3',saved={},query=location.search;
  function plain(x){return!!x&&typeof x==='object'&&!Array.isArray(x)}
  try{saved=JSON.parse(localStorage.getItem(KEY))}catch(e){}
  if(!plain(saved))saved={};Object.keys(saved).forEach(function(n){if(!plain(saved[n]))delete saved[n]});
  // For a while Almanac's hill could be chosen.
  if(saved.almanac){delete saved.almanac['hill is'];delete saved.almanac['marks at sunrise and sunset']}
  function quiet(def){return{'Quiet':[['rest after s',def.idle||20,0,120,1,function(x){H.options.idle=x}],['minutes each',5,0,120,1,function(x){H.options.rotate=x}],['show what is playing',Playing.shown,Playing.show],['a device is on',false,function(x){if(Platform.connect)Platform.connect(x)}]]}}
  // Salon had a panel of its own once. Its settings carry over.
  try{var old=JSON.parse(localStorage.getItem('gallery-home-dials-v2'));if(plain(old)&&!saved.original){var to={grow:'focus grow',speed:'focus ms','let go':'let go ms','key held':'key held ms','apps rise':'apps rise ms',crossfade:'crossfade ms','fade after s':'rest after s'},plain={raise:0,height:150,gap:32,corners:24,resting:1,ring:1,shade:.55,drift:1.050,'crossfade ms':1600,'minutes each':10,'label always':false,clock:34,'focus grow':1.090,'focus ms':260,bounce:.2,'let go ms':180,'key held ms':120,'apps rise ms':460,'rest after s':20};saved.original={};
    Object.keys(old).forEach(function(k){var n=to[k]||k;if(n in plain&&old[k]!==plain[n])saved.original[n]=old[k]})}}catch(e){}
  if(saved.hang2){saved.sfumato=saved.sfumato||saved.hang2;delete saved.hang2}
  function feel(name){return function(x){Motion.feel[name]=x}}
  function store(){try{localStorage.setItem(KEY,JSON.stringify(saved))}catch(e){}}
  // A new picture every five minutes, everywhere: times chosen before that was the rule are let go, once.
  try{if(!localStorage.getItem('gallery-home-five')){Object.keys(saved).forEach(function(n){if(saved[n])delete saved[n]['minutes each']});store();localStorage.setItem('gallery-home-five','1')}}catch(e){}

  // The same choice in every theme that shows pictures, and in Salon.
  function pictures(){var p=Collection.choice;function c(n){return function(x){p[n]=x}}
    return{'Collection':[['source','mix',['paintings','photographs','mix'],c('source')],['photographs in mix',50,0,100,5,c('balance')],['order','varied',['varied','shuffled','in order'],c('order')],['mood','any',['any','bright','dusk','dark','time of day'],c('mood')]].concat(Collection.names.map(function(n){return[n,true,function(x){p.on[n]=x}]}))}}
  function chosen(id){var p=Collection.choice;return id in p.on?p.on[id]:p[id==='photographs in mix'?'balance':id]}

  function build(name,def){var dial={};
    var values=saved[name]=saved[name]||{};panel.innerHTML='';
    var head=document.createElement('div');head.className='head';head.appendChild(THEMES.menu(name,H.pick));head.appendChild(hide);panel.appendChild(head);
    var hint=document.createElement('div');hint.className='hint';hint.textContent='Arrows, Enter and Esc are the remote. Hold Enter on an app to move or hide it.';panel.appendChild(hint);
    var groups=Object.assign({},def.pictures?pictures():{},def.dials,{'Focus':[['focus grow',def.grow,1,1.4,.01,function(x){H.options.grow=x}],['focus ms',(def.feel||{}).speed||250,100,700,10,feel('speed')],['bounce',(def.feel||{}).bounce||.18,0,.6,.01,feel('bounce')],['let go ms',180,60,500,10,feel('release')],['key held ms',120,50,400,10,feel('held')],['apps rise ms',460,200,1000,10,feel('arrive')],['make room ms',260,120,600,10,feel('arrange')]]},quiet(def)),resets=[];
    Object.keys(groups).forEach(function(g){var d=document.createElement('details');var shared=g==='Collection';d.open=!panel.querySelector('details:not(.themes)');d.addEventListener('toggle',function(){if(d.open)[].forEach.call(panel.querySelectorAll('details'),function(x){if(x!==d&&!x.classList.contains('themes'))x.open=false})});d.innerHTML='<summary>'+g+'</summary>';
      groups[g].forEach(function(c){
        var id=c[0],base=typeof c[1]==='function'?c[1]():c[1],toggle=typeof base==='boolean',choice=Array.isArray(c[2]),apply=toggle?c[2]:choice?c[3]:c[5],unit=c[6]||'',l=document.createElement('label');
        if(typeof apply==='string'){var property=apply;apply=function(x){H.css(property,x+unit)}}
        l.innerHTML=toggle?'<span>'+id+'</span><input type="checkbox">':choice?'<span>'+id+'</span><select>'+c[2].map(function(n){return'<option>'+n+'</option>'}).join('')+'</select>':'<i></i><span>'+id+'</span><output></output><input type="range" aria-label="'+id+'" min="'+c[2]+'" max="'+c[3]+'" step="'+c[4]+'">';
        var whole=typeof c[1]==='function';if(whole&&id in values){var asked=fair(c,values[id]);delete values[id];if(asked!==undefined){apply(asked);base=asked}}
        if(!shared&&id in values){var v=fair(c,values[id]);if(v===undefined)delete values[id];else values[id]=v}
        var input=l.querySelector('input,select');
        function set(x){if(toggle){l.className='switch';input.checked=x}else if(choice){l.className='switch';input.value=x}else{input.value=x;l.querySelector('output').textContent=x;l.querySelector('i').style.transform='scaleX('+(x-c[2])/(c[3]-c[2])+')';l.className=x===base?'':'moved'}apply(x)}
        input.addEventListener('input',function(){var x=toggle?input.checked:choice?input.value:+input.value;change(x)});
        function change(x){if(name==='pleinair'&&(id==='hour'||id==='month')&&values.time!=='choose'&&dial.time)dial.time('choose');if(shared){set(x);Collection.save();H.rechoose();count();return}if(whole){set(x);H.refresh();return}if(x===base)delete values[id];else values[id]=x;set(x);store();H.refresh()}
        dial[id]=change;
        l.addEventListener('dblclick',function(){if(toggle||choice)return;delete values[id];set(base);store();H.refresh()});
        if(!shared&&!whole)resets.push(function(){set(base)});set(shared?chosen(id):id in values?values[id]:base);d.appendChild(l)});
      if(shared){var t=document.createElement('div');t.id='count';d.appendChild(t)}
      panel.appendChild(d)});
    function count(){var t=document.getElementById('count'),n=Collection.count();if(t)t.textContent=n+(n===1?' picture':' pictures')+' match'}count();
    window.Tune={theme:name,copyLink:function(){return link(name,values)},pictures:!!def.pictures,pick:H.pick,get:function(n){if(n in Collection.choice||n in Collection.choice.on||n==='photographs in mix')return chosen(n);var f;Object.keys(groups).forEach(function(g){groups[g].forEach(function(c){if(c[0]===n)f=n in values?values[n]:typeof c[1]==='function'?c[1]():c[1]})});return f},set:function(n,x){if(dial[n])dial[n](x)},names:{idle:'rest after s',rotate:'minutes each',height:'height',raise:'raise'}};
    if(def.extra){var ex=document.createElement('div');ex.className='actions extra';def.extra.forEach(function(e){var b=document.createElement('button');b.textContent=e[0];b.onclick=function(){e[1]();b.blur()};ex.appendChild(b)});panel.appendChild(ex)}
    var a=document.createElement('div');a.className='actions';
    a.innerHTML='<button>Copy link to this look</button><button>Copy settings</button><button>'+(def.pictures?'Next picture':'Rest now')+'</button><button>Reset '+def.name+'</button><button>Reset all</button>';panel.appendChild(a);
    var b=a.children;
    function said(x,text){var was=x.textContent;x.textContent=text;setTimeout(function(){x.textContent=was},1300);x.blur()}
    function copy(x,text){(navigator.clipboard?navigator.clipboard.writeText(text):Promise.reject()).then(function(){said(x,'Copied')},function(){window.prompt('Copy this:',text)})}
    b[0].onclick=function(){copy(this,link(name,values))};
    b[1].onclick=function(){var all={theme:name,settings:{}};Object.keys(groups).forEach(function(g){groups[g].forEach(function(c){var base=typeof c[1]==='function'?c[1]():c[1];all.settings[c[0]]=g==='Collection'?chosen(c[0]):c[0] in values?values[c[0]]:base})});copy(this,JSON.stringify(all,null,1))};
    b[2].onclick=function(){if(def.pictures)H.show(1,true);else H.rest(!H.resting,true);this.blur()};
    b[3].onclick=function(){values=saved[name]={};resets.forEach(function(r){r()});store();H.refresh();this.blur()};
    b[4].onclick=function(){saved={};store();Collection.reset();Apps.reset();H.go(name)};
    var kb=document.createElement('button');kb.id='keys-button';kb.textContent=Keys.shown()?'Hide keys on screen':'Show keys on screen';kb.style.gridColumn='1/3';kb.onclick=function(){Keys.toggle();this.blur()};a.appendChild(kb);
    var foot=document.createElement('div');foot.className='hint';foot.innerHTML='<a href="credits.html" target="_blank" rel="noopener">Pictures and credits</a>';panel.appendChild(foot);
    if(def.layout)def.layout();
    try{if(theyChose)localStorage.setItem('theme',name)}catch(e){}
    try{history.replaceState(null,'',location.pathname+'?theme='+name+(clean?'&clean':''))}catch(e){}
  }
  var theyChose=false;H.pick=function(id){theyChose=true;H.go(id);Keys.announce(id)};
  /* A look as a link: the theme, whatever has been moved from its starting place, and the choice of pictures. */
  function plus(x){return encodeURIComponent(String(x)).replace(/%20/g,'+')}
  function link(name,values){var q=['theme='+name],p=Collection.choice,d=H.directions[name],place=Weather.place();Object.keys(values).forEach(function(k){if(k!=='place')q.push(plus(k)+'='+plus(values[k]))});
    if(d.pictures){[['source','mix'],['balance',50],['order','varied'],['mood','any']].forEach(function(x){if(p[x[0]]!==x[1])q.push(x[0]+'='+plus(p[x[0]]))});var off=Collection.names.filter(function(n){return!p.on[n]});if(off.length)q.push('without='+off.join('+'))}
    // The person's own town is never put in a link.
    if((name==='pleinair'||name==='almanac')&&!place.home&&place!==PLACES[0])q.push('place='+plus(place.name));
    return location.origin+location.pathname+'?'+q.join('&')}
  // What a link asks for is shown, but only kept once the visitor changes something.
  function arrive(){var q={},theme;query.slice(1).split('&').forEach(function(x){var i=x.indexOf('=');if(i>0)try{q[decodeURIComponent(x.slice(0,i).replace(/\+/g,' '))]=decodeURIComponent(x.slice(i+1).replace(/\+/g,' '))}catch(e){}});
    theme=(q.theme||q.direction||'').replace(/^hang2?$/,'sfumato').replace(/^(salon)$/,'original').replace(/^encore$/,'listening').replace(/^plein-?air$/,'pleinair');if(!H.directions[theme])theme='';
    var asked=Object.keys(q).filter(function(k){return k!=='theme'&&k!=='direction'&&k!=='clean'});if(!theme||!asked.length)return theme;
    var p=Collection.choice,look={};if(H.directions[theme].pictures){p.source='mix';p.balance=50;p.order='varied';p.mood='any'}
    asked.forEach(function(k){var x=q[k];if(k==='balance'){var n=+x;if(n>=0&&n<=100)p.balance=n}else if(k==='source'||k==='order'||k==='mood'){if(['paintings','photographs','mix','varied','shuffled','in order','any','bright','dusk','dark','time of day'].indexOf(x)>=0)p[k]=x}else if(k==='without')Collection.names.forEach(function(n){p.on[n]=x.split(' ').indexOf(n)<0});else if(k==='place')Weather.stand(x,true);else look[k]=x});
    saved[theme]=look;return theme}
  // Only a value the dial could really have is taken from a link.
  function fair(c,x){if(typeof c[1]==='boolean')return x===true||x==='true';if(Array.isArray(c[2]))return c[2].indexOf(x)>=0?x:undefined;var n=+x;return isFinite(n)?Math.max(c[2],Math.min(c[3],n)):undefined}
  H.onchange=build;
  var clean=/[?&]clean/.test(query),hide=THEMES.hide(panel,clean);
  LOGOS.ready.then(function(){H.fit();var theme=arrive();if(!theme)try{theme=localStorage.getItem('theme')||localStorage.getItem('gallery-home-theme')}catch(e){}H.go(theme||'original')});
})();
