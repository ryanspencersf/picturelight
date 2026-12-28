// Sfumato. It opens as a picture and nothing else. Apps come with the remote, climb over the picture as you go
// down, and the picture softens behind them a step at a time. Leave it alone and only the picture is left.
(function(){
  'use strict';
  var H=window.Home,opt={shade:.8,wait:0,mark:84,height:150,gap:32,raise:0,blur:7,dim:.34,half:.36,steps:2,soften:560,first:0,credit:true,fade:1400,drift:1.05},gallery,levels,grid,corner,art,cornerTimer,time,tools;
  function ink(){var l=art&&art.lum;if(!l)return;H.ink([time,tools],[l[0],l[1]],.56*opt.shade,true);H.ink(corner,l[2],0)}
  // Two softened copies, one light and one deep. Each step down fades in the next.
  // The one in view is made with the picture. The other is made later, by itself, while the remote is quiet, or when it is first needed.
  var made=[],making;
  function seen(n){return depth===n+1||!n&&!depth&&opt.first>0&&!H.resting}
  function make(n,ms){if(!art||!art.small||made[n]===art)return;made[n]=art;var c=softCopy(art.small,art.at,n?opt.blur:opt.blur*opt.half,n?opt.dim:opt.dim*.6,art.trim),l=levels[n];if(ms>1&&seen(n)&&l.firstChild)return Motion.dissolve(l,c,ms);l.innerHTML='';l.appendChild(c)}
  function makeRest(after){clearTimeout(making);making=setTimeout(function(){H.quietly(function(){if(H.name!=='sfumato')return;var n=made[0]!==art?0:made[1]!==art?1:-1;if(n<0||H.asleep())return;make(n,1);makeRest(400)})},after)}
  function soften(ms){[0,1].forEach(function(n){if(seen(n))make(n,ms)});makeRest(ms+500)}
  // Only one of them ever fades at a time. The lighter one is put in place, or taken away, while the deeper covers it.
  var depth=0,coverTimer;
  function put(l,x,now){l.style.transition=now?'none':'';l.style.opacity=x;if(now)void l.offsetWidth}
  function focusBehind(){var to=H.resting?0:Math.min(H.row(),opt.steps),was=depth;if(to===was){if(!to)put(levels[0],H.resting?0:opt.first);return}depth=to;if(to)make(to-1,1);clearTimeout(coverTimer);
    if(to===2){put(levels[1],1);coverTimer=setTimeout(function(){put(levels[0],0,true)},opt.soften+60)}
    else if(was===2){if(to)put(levels[0],1,true);put(levels[1],0)}
    else put(levels[0],to?1:H.resting?0:opt.first)}
  // The credit shows when the picture changes, then leaves the picture alone.
  function credit(){clearTimeout(cornerTimer);var on=H.resting&&opt.credit;corner.classList.toggle('on',on);if(on)cornerTimer=setTimeout(function(){corner.classList.remove('on')},6000)}
  // It waits until the apps have left its corner.
  function later(){clearTimeout(cornerTimer);corner.classList.remove('on');if(H.resting)cornerTimer=setTimeout(credit,800)}

  H.directions.sfumato={
    name:'Sfumato',pictures:true,grow:1.09,idle:12,quiet:true,
    dials:{
     'Apps':[['raise',0,0,300,2,function(x){opt.raise=x}],['height',150,100,220,1,function(x){opt.height=x}],['gap',32,8,72,1,function(x){opt.gap=x}],['corners',20,0,80,1,'radius','px'],['mark size',84,50,110,1,function(x){opt.mark=x}]],
     'Blur':[['blur',7,1,18,.5,function(x){opt.blur=x}],['darken',.34,0,.8,.01,function(x){opt.dim=x}],['steps',2,1,2,1,function(x){opt.steps=x}],['first step',.36,.05,1,.01,function(x){opt.half=x}],['on first row',0,0,1,.01,function(x){opt.first=x}],['soften ms',560,80,1200,10,function(x){opt.soften=x;H.css('soften',x+'ms')}],['soften after ms',0,0,400,10,'wait','ms']],
     'Picture':[['foot shade',.8,0,1,.01,function(x){opt.shade=x;H.css('shade',x);ink()}],['drift',1.05,1,1.15,.005,function(x){opt.drift=x}],['crossfade ms',1400,200,4000,50,function(x){opt.fade=x}],['credit size',28,20,48,1,'title','px'],['credit',true,function(x){opt.credit=x}]]},
    start:function(){
      art=null;depth=0;made=[];gallery=H.el('gallery fill');levels=[1,2].map(function(){return H.el('soft fill')});H.el('shade foot');H.el('shade head');
      time=H.el('when inkable',H.time);tools=H.el('tools inkable');corner=H.el('corner inkable');
      var top=null;['Gallery','Inputs','Settings'].forEach(function(n){var b=document.createElement('button');b.setAttribute('aria-label',n);b.innerHTML=H.icon(n,32);tools.appendChild(b);var i=H.add(b,{grow:1.1});top=top||i});H.playingLine(tools,top);
      grid=H.grid({columns:5,left:96,width:1728,climbs:true,top:function(){return 1080-84-opt.raise-opt.height},height:function(){return opt.height},gap:function(){return opt.gap},
        face:function(a){return'<span>'+mark(a,opt.mark,'#f6f0e4')+'</span><span class="lit">'+mark(a,opt.mark,'#1a1714')+'</span>'}})},
    stop:function(){clearTimeout(cornerTimer);clearTimeout(coverTimer);clearTimeout(making);made=[];if(art)art.small=null},
    picture:function(a,image,pace){
      if(art&&art!==a)art.small=null;art=a;a.small=image;ink();var ms=pace(opt.fade),now=H.layer(a,image);
      soften(ms);Motion.dissolve(gallery,now,ms);Motion.drift(now,opt.drift,90);
      corner.classList.remove('on');clearTimeout(cornerTimer);cornerTimer=setTimeout(function(){corner.innerHTML='<i>'+a.title+'</i>'+a.artist;credit()},ms*.6);return now},
    // The picture begins to soften as the rows set off, and settles just after them.
    focus:function(){grid.climb();focusBehind()},
    rest:function(){focusBehind();later()},
    settled:focusBehind,
    layout:function(){made=[];if(art)soften(1);focusBehind()}
  };
})();
