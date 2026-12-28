/* What Spotify is playing on the person's account, and what it played before. Nothing here runs until they connect it
   (tools/connect-spotify.js on a computer), which leaves a sign-in on the TV that can see and control playback only.
   It asks only while Home is on screen, so an app underneath never shares the TV with it. */
window.Spotify=(function(){
  'use strict';
  var APP='spotify-beehive',KEY='gallery-home-spotify',PAST='gallery-home-spotify-past',WANT='gallery-home-spotify-want',MINUTE=60000;
  var auth=read(KEY),token='',until=0,asking=null,state=null,got=0,past=read(PAST),pastAt=0,quiet=0,timer=0,told=[];
  if(!Array.isArray(past))past=[];
  function read(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
  function keep(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
  function tell(){told.forEach(function(f){f()})}
  function connected(){return!!(auth&&auth.id&&auth.refresh)}

  // A sign-in lasts about six months. When it ends, the top row is simply empty again.
  function ticket(){
    if(token&&Date.now()<until)return Promise.resolve(token);if(asking)return asking;
    asking=fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&client_id='+encodeURIComponent(auth.id)+'&refresh_token='+encodeURIComponent(auth.refresh)})
      .then(function(r){return r.json().then(function(j){
        if(r.status===400&&j.error==='invalid_grant'){auth=null;keep(KEY,null);state=null;tell()}
        if(!r.ok||!j.access_token)throw Error('sign-in '+r.status);
        token=j.access_token;until=Date.now()+(j.expires_in-60)*1000;if(j.refresh_token&&j.refresh_token!==auth.refresh){auth.refresh=j.refresh_token;keep(KEY,auth)}return token})});
    function done(){asking=null}asking.then(done,done);return asking}
  function api(method,path,body,again){
    if(!connected()||Date.now()<quiet)return Promise.reject(Error('not now'));
    return ticket().then(function(t){return fetch('https://api.spotify.com/v1/me/player'+path,{method:method,headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})}).then(function(r){
      if(r.status===401&&!again){token='';return api(method,path,body,true)}
      if(r.status===429)quiet=Date.now()+(+r.headers.get('Retry-After')||60)*1000;
      if(!r.ok)throw Error('Spotify '+r.status);if(r.status===204||method!=='GET')return null;return r.json()})}

  // A song or an episode, as the themes want it. resume holds the song and the album or playlist it was heard in.
  function item(t,from){
    if(!t||!t.name)return null;var by=t.artists?t.artists.map(function(a){return a.name}).join(', '):t.show?t.show.name:'',pictures=(t.album||t.show||t).images||t.images||[],c=from&&/^spotify:(album|playlist):/.test(from.uri||'')?from.uri:'';
    return{id:APP,name:'Spotify',title:t.name,artist:by,cover:pictures[0]?pictures[0].url:'',resume:t.uri+(c?'|'+c:''),album:t.album&&t.album.uri||t.uri}}
  function now(){
    if(!state)return null;var at=state.at+(state.playing?(Date.now()-got)/1000:0);
    return{id:APP,name:'Spotify',title:state.title,artist:state.artist,cover:state.cover,resume:state.resume,playing:state.playing,at:Math.min(at,state.length||at),length:state.length,canControl:state.canControl}}
  function look(){
    clearTimeout(timer);if(!connected())return;
    api('GET','?additional_types=episode').then(function(j){
      var was=now(),s=j&&item(j.item,j.context);if(s){s.playing=!!j.is_playing;s.at=(j.progress_ms||0)/1000;s.length=(j.item.duration_ms||0)/1000;s.canControl=!!(j.device&&!j.device.is_restricted)}
      state=s;got=Date.now();var is=now();
      if(!was!==!is||is&&(was.title!==is.title||was.artist!==is.artist||was.playing!==is.playing||was.canControl!==is.canControl||Math.abs(was.at-is.at)>3))tell();
      if(Date.now()-pastAt>5*MINUTE)before();next()},next)}
  // Again at the end of the song, or in a little while.
  function next(){clearTimeout(timer);if(document.hidden||!connected())return;var s=now(),left=s&&s.playing&&s.length?(s.length-s.at)*1000+800:Infinity;timer=setTimeout(look,Math.max(1500,quiet-Date.now(),Math.min(left,s&&s.playing?10000:30000)))}
  // One song from each album, so an evening with one record is one thing to go back to.
  function before(){pastAt=Date.now();api('GET','/recently-played?limit=40').then(function(j){
    var seen={},l=[];((j||{}).items||[]).forEach(function(x){var s=item(x.track,x.context);if(!s||seen[s.album]||l.length>2)return;seen[s.album]=1;s.at=Date.parse(x.played_at)||0;l.push(s)});
    if(JSON.stringify(l)===JSON.stringify(past))return;past=l;keep(PAST,l);tell()},function(){pastAt=0})}

  function ask(method,path){return api(method,path).then(function(){setTimeout(look,500)},function(){tell();look()})}

  /* Picking a song up again. Spotify on the TV takes a few seconds to answer after it opens, and by then this page has
     closed; the next one, loaded out of sight, finishes the job. */
  function pick(resume){if(!connected()||!resume)return;var s=now(),same=!!s&&s.resume.split('|')[0]===resume.split('|')[0];if(same&&s.playing)return;keep(WANT,{resume:resume,same:same,at:Date.now()});finish()}
  function finish(){
    var w=read(WANT);if(!w||!connected())return;if(!(Date.now()-w.at<30000))return keep(WANT,null);
    function again(){setTimeout(finish,1500)}
    api('GET','/devices').then(function(j){
      var tvs=((j||{}).devices||[]).filter(function(d){return d.type==='TV'&&d.id&&!d.is_restricted}),d=tvs.filter(function(d){return/lg|webos/i.test(d.name)})[0]||tvs[0];if(!d)return again();
      var at='/play?device_id='+encodeURIComponent(d.id),p=w.resume.split('|'),alone={uris:[p[0]]};
      return api('PUT',at,w.same?null:p[1]?{context_uri:p[1],offset:{uri:p[0]}}:alone).catch(function(e){return api('PUT',at,alone)}).then(function(){keep(WANT,null)})}).catch(again)}

  document.addEventListener('visibilitychange',function(){clearTimeout(timer);if(!document.hidden)timer=setTimeout(look,250)});
  if(connected()){setTimeout(look,1200);finish()}
  return{app:APP,connected:connected,now:now,look:look,pick:pick,past:function(){return past},listen:function(f){told.push(f)},
    toggle:function(){var s=now();if(!s)return;state.at=s.at;got=Date.now();state.playing=!s.playing;ask('PUT',s.playing?'/pause':'/play')},
    next:function(){ask('POST','/next')},previous:function(){ask('POST','/previous')}}
})();
