// What is playing now, from Platform.playing(). It counts forward by itself between updates, and remembers when each
// thing was last heard. Shown as one quiet line in every theme's top row, unless the person has turned that off.
var Playing=(function(){
  'use strict';
  var KEY='gallery-home-playing',base=null,got=0,heard=0,told=[],shown=true;
  try{shown=localStorage.getItem(KEY)!=='off'}catch(e){}
  function read(){var p=null;try{p=Platform.playing&&Platform.playing()}catch(e){}base=p&&(p.title||p.name)?p:null;got=Date.now();if(base&&base.playing)heard=got}
  function tell(){told.forEach(function(f){f()})}
  function now(){if(!base)return null;var at=(+base.at||0)+(base.playing?(Date.now()-got)/1000:0),n=+base.length||0;if(base.playing)heard=Date.now();
    return{title:base.title||'',artist:base.artist||'',name:base.name||'',cover:base.cover||'',source:base.id||'',resume:base.resume,playing:!!base.playing,at:n?Math.min(at,n):at,length:n,canControl:!!base.canControl,heard:heard}}
  function same(a,b){return!!a&&!!b&&(a.resume!==undefined&&a.resume===b.resume||!!a.title&&a.title===b.title&&(a.artist||'')===(b.artist||''))}
  read();if(Platform.onPlaying)Platform.onPlaying(function(){read();tell()});
  return{now:now,same:same,listen:function(f){told.push(f)},refresh:function(){read();tell()},
    // The icon answers at once; the device then confirms or corrects it.
    toggle:function(){var p=now();if(!p||!p.canControl)return;base=Object.assign({},base,{playing:!p.playing,at:p.at});got=Date.now();tell();Platform.toggle()},
    skip:function(by){var p=now();if(!p||!p.canControl)return;if(by>0)Platform.next();else Platform.previous()},
    shown:function(){return shown},show:function(v){shown=!!v;try{localStorage.setItem(KEY,shown?'on':'off')}catch(e){}tell()}}
})();
