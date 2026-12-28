// Salon, the original: a picture fills the wall, and the apps stand along its foot in their own colors.
(function(){
  'use strict';
  var H=window.Home,opt={shade:.55,height:150,gap:32,raise:0,mark:84,fade:1600,drift:1.05},gallery,placard,grid,time,tools,up;
  // The top row is judged as one, and the label by itself.
  function ink(){var l=up&&up.lum;if(!l)return;H.ink([time,tools],[l[0],l[1]],.38*opt.shade,true);H.ink(placard,l[2],.3*opt.shade)}
  H.directions.original={
    name:'Salon',pictures:true,grow:1.09,idle:20,feel:{speed:260,bounce:.2},
    dials:{
     'Apps':[['raise',0,0,300,2,function(x){opt.raise=x}],['height',150,100,240,2,function(x){opt.height=x}],['gap',32,8,72,1,function(x){opt.gap=x}],['corners',20,0,80,1,'radius','px'],['mark size',84,50,110,1,function(x){opt.mark=x}],['resting',1,.3,1,.01,'rest'],['ring',1,0,1,.01,'ring']],
     'Picture':[['shade',.55,0,1,.01,function(x){opt.shade=x;H.css('scrim',x);ink()}],['drift',1.05,1,1.2,.005,function(x){opt.drift=x}],['crossfade ms',1600,200,5000,100,function(x){opt.fade=x}],['label always',false,function(x){H.stage().classList.toggle('labelled',x)}],['clock',34,22,80,1,'clock','px']]},
    start:function(){
      gallery=H.el('gallery fill');H.el('scrim foot');H.el('scrim head');time=H.el('now inkable',H.time);var c=tools=H.el('controls inkable');placard=H.el('placard inkable','<b></b><span></span>');
      var top=null;['Gallery','Inputs','Settings'].forEach(function(n){var b=document.createElement('button');b.setAttribute('aria-label',n);b.innerHTML=H.icon(n,32);c.appendChild(b);var i=H.add(b,{grow:1.1});top=top||i});H.playingLine(c,top);
      grid=H.grid({columns:5,left:96,width:1728,climbs:true,peek:1,top:function(){return 1080-84-opt.raise-opt.height},height:function(){return opt.height},gap:function(){return opt.gap},
        face:function(a){return'<span style="background:'+a.plate+'">'+mark(a,opt.mark,'brand')+'</span>'}})},
    picture:function(art,image,pace){var now=H.layer(art,image);up=art;ink();Motion.dissolve(gallery,now,pace(opt.fade));Motion.drift(now,opt.drift,60);
      placard.firstChild.textContent=art.title;placard.lastChild.textContent=art.artist+(art.place?', '+art.place:'');return now},
    focus:function(){grid.climb()}
  };
})();
