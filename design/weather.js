// Real weather for the place that has been chosen, from Open-Meteo, asked at most every twenty minutes for each place.
var Weather=(function(){
  'use strict';
  function read(k){try{return JSON.parse(localStorage.getItem('gallery-home-'+k))||null}catch(e){return null}}
  function keep(k,v){try{localStorage.setItem('gallery-home-'+k,JSON.stringify(v))}catch(e){}}
  // How much of the reported cloud to draw. The sky is the point, so by default it is let through.
  var CLOUDS=['lighter','as reported','clear skies'],clouds=read('clouds');if(CLOUDS.indexOf(clouds)<0)clouds='lighter';
  var place,all=read('weather')||{},asking={},listeners=[],want=read('place');
  function named(n){return PLACES.filter(function(p){return p.name===n})[0]}
  place=named(want)||PLACES[0];
  /* Fahrenheit where people use it, Celsius everywhere else, until the person chooses. The language setting says which
     country it is; if it names none, the clock's time zone does. */
  function local(){var r=/[-_]([A-Z]{2})\b/.exec(navigator.language||''),z='';if(r)return/^(US|LR|KY|BS|BZ|PW|FM|MH)$/.test(r[1])?'F':'C';try{z=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}
    return/^US\/|^America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Indiana|Kentucky|North_Dakota)|^Pacific\/Honolulu/.test(z)?'F':'C'}
  var unit=read('unit');if(unit!=='F'&&unit!=='C')unit=local();
  function now(){var w=all[place.name];return w&&Date.now()-w.at<3*3600000?{at:w.at,degrees:Math.round(unit==='C'?(w.degrees-32)*5/9:w.degrees),unit:unit,cover:w.cover,code:w.code}:null}
  /* A second opinion for when the first service is out of reach or has had enough of us for the day: the Norwegian
     weather institute, which covers the world and needs no key. Its words for the weather become the same codes. */
  function norway(p){return fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat='+p.lat.toFixed(1)+'&lon='+p.lon.toFixed(1)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){
    var l=j.properties.timeseries.filter(function(t){return Date.parse(t.time)<=Date.now()}),d=(l[l.length-1]||j.properties.timeseries[0]).data,n=d.instant.details,s=((d.next_1_hours||d.next_6_hours||{}).summary||{}).symbol_code||'';
    return{degrees:n.air_temperature*9/5+32,cover:n.cloud_area_fraction/100,code:/thunder/.test(s)?95:/snow/.test(s)?73:/sleet/.test(s)?67:/rain/.test(s)?(/heavy/.test(s)?65:/light/.test(s)?61:63):/fog/.test(s)?45:0}})}
  function ask(){var p=place,w=all[p.name];if(document.hidden||asking[p.name]||w&&Date.now()-w.at<20*60000)return;asking[p.name]=true;
    fetch('https://api.open-meteo.com/v1/forecast?latitude='+p.lat.toFixed(1)+'&longitude='+p.lon.toFixed(1)+'&current=temperature_2m,cloud_cover,weather_code&temperature_unit=fahrenheit').then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){return{degrees:j.current.temperature_2m,cover:j.current.cloud_cover/100,code:j.current.weather_code}}).catch(function(){return norway(p)}).then(function(w){
      if(!isFinite(w.degrees)||!isFinite(w.cover))throw 0;w.at=Date.now();all[p.name]=w;keep('weather',all);asking[p.name]=false;listeners.forEach(function(f){f()})}).catch(function(){setTimeout(function(){asking[p.name]=false},60000)})}
  setInterval(ask,60000);ask();
  // What Plain Air should draw: cover from 0 to 1, a kind, and how strongly to draw rain, snow or fog.
  function sky(){var w=window.Platform&&Platform.weather&&Platform.weather(),c;if(!w||w.cover===undefined)w=now();if(!w)return{cover:.08,kind:'clear',weight:1,unknown:true};c=w.code;
    var kind=c===45||c===48?'fog':c>=71&&c<=77||c===85||c===86?'snow':c>=51?'rain':w.cover>.3?'cloudy':'clear';
    if(clouds==='clear skies')return{cover:0,told:0,kind:'clear',weight:1};if(clouds==='as reported')return{cover:w.cover,told:w.cover,kind:kind,weight:1};
    // Broken cloud lets more sky through than there is. But a gray day is gray, and rain never falls out of a blue one.
    return{cover:kind==='rain'||kind==='snow'?.92:w.cover>.85?.7:Math.min(.42,w.cover*.44),told:w.cover,kind:kind,weight:1}}
  return{now:now,sky:sky,unit:function(){return unit},setUnit:function(x){if(x!=='F'&&x!=='C'||x===unit)return;unit=x;keep('unit',x);listeners.forEach(function(f){f()})},choices:CLOUDS,clouds:function(){return clouds},setClouds:function(x){if(CLOUDS.indexOf(x)<0||x===clouds)return;clouds=x;keep('clouds',x);listeners.forEach(function(f){f()})},place:function(){return place},stand:function(n,visiting){var p=named(n);if(!p||p===place)return;place=p;if(!visiting)keep('place',n);ask();listeners.forEach(function(f){f()})},
    // Only the person's own place goes without its name.
    forget:function(n){delete all[n]},tell:function(){listeners.forEach(function(f){f()})},words:function(){if(Town.pending())return'';var w=Platform.weather();return w&&w.degrees!==null&&w.degrees!==undefined?w.degrees+'°'+(Platform.sample&&!place.home?' in '+place.name:''):''},listen:function(f){listeners.push(f)}}
})();
