/* The one place the themes meet the device. On a TV, define window.Platform before this file loads and it is used as it
   is. Anywhere else this stand-in answers instead, with a sample set of apps and devices, and nothing really opens.

   apps()      [{id, name, plate}]        everything installed; plate is optional     onApps(fn)
   inputs()    [{id, name, port, live}]   devices that are on; always first           onInputs(fn)
   recent()    [{id, name, at}]           newest first, at in milliseconds; music may add title, artist, cover, resume
   playing()   {title, artist, cover, playing, at, length, canControl} or null; at in seconds, at that moment. It may
               also give id and resume, or only a name                                                onPlaying(fn)
   toggle(), next(), previous()           only asked for when canControl is true
   open(id, resume)  starts it, passing back resume if the item had one; then call Home.leave() once it has opened, or Home.failed(text) if it did not
   weather()   {degrees, unit} or null; cover (0 to 1) and code are used by Plain Air if given        onWeather(fn)
   whereabouts(fn)  optional: {country} in two letters, and postcode if the TV will tell, or null; only asked the first time
   settings()  the TV's own settings            back()  to whatever is running underneath
   preview(id, element), stopPreview()          the live picture; add or remove the class "live" on the tile
   shows(id)   optional: false if that device cannot be shown now, 'under' if it is what Home was opened over       */
window.Platform=window.Platform||(function(){
  'use strict';
  var HOUR=3600000,KEY='gallery-home-used',used={},device=false,told=[];
  try{used=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
  var BOX={id:'hdmi.box',name:'Apple TV 4K',port:'HDMI 2',live:true},GAME={id:'hdmi.game',name:'Switch 2',port:'HDMI 3',live:false};
  var SAMPLE=[['hdmi.box',3.2],['com.wbd.stream',21],['hdmi.game',28],['netflix',49],['youtube.leanback.v4',72]];
  function named(id){return id===BOX.id?BOX.name:id===GAME.id?GAME.name:(APPS.filter(function(a){return a.id===id})[0]||{}).name}
  // A sample player: public-domain works, with paintings for covers. Nothing is heard.
  var on=0,going=true,from=Date.now()-TRACKS[0].at*1000,held=TRACKS[0].at,ended,heardAt=[0,9*HOUR,30*HOUR,75*HOUR].map(function(x){return Date.now()-x}),listeners=[];
  function art(t){return commons(COVERS[t.art].file,960)}
  function place(){return going?(Date.now()-from)/1000:held}
  function changed(){clearTimeout(ended);if(going)ended=setTimeout(function(){play(on+1)},Math.max(1,TRACKS[on].length-place())*1000);listeners.forEach(function(f){f()})}
  function play(n){heardAt[on]=Date.now();on=(n+TRACKS.length)%TRACKS.length;going=true;from=Date.now();changed()}
  function song(i){var t=TRACKS[i];return{id:'spotify-beehive',name:'Spotify',at:i===on?Date.now():heardAt[i],title:t.title,artist:t.by,cover:art(t),resume:'track:'+i}}
  return{sample:true,
    playing:function(){var t=TRACKS[on];return{id:'spotify-beehive',title:t.title,artist:t.by,cover:art(t),resume:'track:'+on,playing:going,at:place(),length:t.length,canControl:true}},
    onPlaying:function(f){listeners.push(f);if(!ended)changed()},
    toggle:function(){if(going)held=place();else from=Date.now()-held*1000;going=!going;changed()},next:function(){play(on+1)},previous:function(){if(place()>4)play(on);else play(on-1)},
    apps:function(){return APPS.map(function(a){return{id:a.id,name:a.name}})},onApps:function(){},
    inputs:function(){return device?[BOX]:[]},onInputs:function(f){told.push(f)},
    // Only here, so a connected device can be tried from the panel.
    connect:function(on){if(device===on)return;device=on;told.forEach(function(f){f()})},connected:function(){return device},
    recent:function(){var now=Date.now(),l=SAMPLE.map(function(x){return{id:x[0],at:now-x[1]*HOUR}}).filter(function(x){return!used[x.id]});Object.keys(used).forEach(function(id){l.push({id:id,at:used[id]})});
      return l.filter(function(x){return x.id!=='spotify-beehive'}).map(function(x){x.name=named(x.id);return x}).filter(function(x){return x.name}).concat(TRACKS.map(function(t,i){return song(i)})).sort(function(a,b){return b.at-a.at})},
    open:function(id,resume){var n=/^track:(\d)$/.exec(resume||'');if(n&&+n[1]!==on)play(+n[1]);else if(n&&!going)this.toggle();used[id]=Date.now();try{localStorage.setItem(KEY,JSON.stringify(used))}catch(e){}setTimeout(function(){Home.leave()},1500)},
    weather:function(){return Weather.now()},onWeather:function(f){Weather.listen(f)},
    settings:function(){Home.say('On a TV, this opens its own settings.')},back:function(){},preview:function(){},stopPreview:function(){}}
})();
