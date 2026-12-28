/* The person's own town, wherever that is. Worked out by itself the first time, or chosen from the sofa; kept on this device only, and
   never put in a link.
   Its hills are real: heights around it are asked for once from Open-Meteo, a few at a time, and the skyline is worked out
   from those. Until they arrive, or without internet, it stands among low hills of its own. */
var Town=(function(){
  'use strict';
  var KEY='gallery-home-town',D=Math.PI/180,EARTH=6371,own=null,told=[],busy=0;
  function read(){try{var t=JSON.parse(localStorage.getItem(KEY));return t&&typeof t==='object'&&typeof t.name==='string'&&t.name&&Math.abs(t.lat)<=90&&Math.abs(t.lon)<=180&&zone(t.tz)?t:null}catch(e){return null}}
  function keep(){try{if(own){var o={};['name','region','lat','lon','tz','people','far','mid','near','sea','rise','snow','summer','part','how'].forEach(function(k){if(own[k]!==undefined)o[k]=own[k]});localStorage.setItem(KEY,JSON.stringify(o))}}catch(e){}}
  function zone(z){try{new Intl.DateTimeFormat('en',{timeZone:z});return typeof z==='string'&&!!z}catch(e){return false}}
  function apart(a,b){var p=Math.sin((b.lat-a.lat)*D/2),q=Math.sin((b.lon-a.lon)*D/2);return 2*EARTH*Math.asin(Math.sqrt(p*p+Math.cos(a.lat*D)*Math.cos(b.lat*D)*q*q))}

  // A place like the others, but nobody else's: home, so its name is not written under the sky and never leaves here.
  function dress(t){var hot=Math.abs(t.lat)<23.5,seed=Math.abs(t.lat*7.3+t.lon*3.1)%50;
    t.home=t.town=true;t.unit=20;t.land=hot?['#26382a','#29392a']:['#2a352c','#2d3a2c'];t.trees=.55;if(t.people>1.5e6)t.dim=4;else if(t.people>2e5)t.dim=4.8;
    if(whole(t))delete t.ridge;else t.ridge=function(layer,az,wave){return[1.500+1.100*wave(az,3+seed,3),.75+.7*wave(az,7+seed,5),-.35+.4*wave(az,11+seed,9),-2.5+.6*wave(az,15+seed,15)][layer]};return t}
  function whole(t){return[t.far,t.mid,t.near].every(function(l){return Array.isArray(l)&&l.length>=72&&l.every(function(x){return typeof x==='number'})})&&typeof t.sea==='string'&&t.sea.length===t.far.length}
  function seat(){if(own&&PLACES.indexOf(own)<0)PLACES.unshift(own)}
  own=read();if(own){dress(own);seat()}

  /* The skyline, every four degrees, from heights at fifteen distances. The service is free and allows six hundred heights a minute, so
     they are asked for a hundred at a time, eleven seconds apart, and what has come is kept in case the television is turned off. */
  var STEP=4,PACE=11000,KM=[.9,1.700,2.800,4,5.500,7.500,10,12.5,15.5,19,24,31,40,52,68];
  function go(t,az,km){var a=az*D,p=t.lat*D,q=km/EARTH,y=Math.asin(Math.sin(p)*Math.cos(q)+Math.cos(p)*Math.sin(q)*Math.cos(a));return[y/D,((t.lon+Math.atan2(Math.sin(a)*Math.sin(q)*Math.cos(p),Math.cos(q)-Math.sin(p)*Math.sin(y))/D+540)%360)-180]}
  function measure(t){if(whole(t)||busy)return;var mine=busy=Date.now(),spots=[[t.lat,t.lon]],heights=(Array.isArray(t.part)?t.part:[]).filter(function(x){return typeof x==='number'}),tries=0;
    for(var az=0;az<360;az+=STEP)KM.forEach(function(km){spots.push(go(t,az,km))});
    function stop(){if(busy===mine)busy=0}
    (function next(){if(own!==t||busy!==mine)return stop();if(heights.length>=spots.length){stop();raise(t,heights);return}
      var lot=spots.slice(heights.length,heights.length+100),q=function(n){return lot.map(function(s){return s[n].toFixed(3)}).join()};
      fetch('https://api.open-meteo.com/v1/elevation?latitude='+q(0)+'&longitude='+q(1)).then(function(r){if(!r.ok)throw r.status;return r.json()}).then(function(j){if(own!==t||busy!==mine)return stop();if(!j.elevation||j.elevation.length!==lot.length)throw 0;heights=heights.concat(j.elevation.map(function(h){return h>0?Math.round(h):0}));tries=0;t.part=heights;keep();setTimeout(next,PACE)}).catch(function(e){if(++tries>6)return stop();setTimeout(next,e===429?61000:tries*8000)})})()}
  function raise(t,h){var eye=h[0]+6,far=[],mid=[],near=[],sea='',top=0,peak=0,n=1;
    for(var az=0;az<360;az+=STEP){var best=[-1,-1,-1],wet=0;KM.forEach(function(km){var m=h[n++],a=Math.atan2(m-eye-km*km*1e6/(2*EARTH*1160),km*1000)/D,b=km>=11?0:km>=3.500?1:2;best[b]=Math.max(best[b],a);peak=Math.max(peak,m);if(km<8&&m<=1)wet++});
      far.push(Math.round(best[0]*20));mid.push(Math.round(best[1]*20));near.push(Math.round(best[2]*20));sea+=wet>=4?'1':'0';top=Math.max(top,best[0],best[1])}
    delete t.part;t.far=far;t.mid=mid;t.near=near;t.sea=sea;t.rise=Math.round(Math.min(1.300,Math.max(.3,5.5/Math.max(top,.1)))*100)/100;
    if(peak>2500&&Math.abs(t.lat)>35){t.snow='far';t.summer=t.lat>0?[6,10]:[12,12]}
    dress(t);keep();told.forEach(function(f){f(t)})}

  // Towns whose names begin that way. Those that keep the same time as this television come first, then the larger ones.
  var asked=0,here='';try{here=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}
  function find(text,done){var mine=++asked;text=text.trim();if(text.length<2)return done([]);
    fetch('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(text)+'&count=100&language=en&format=json').then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){if(mine!==asked)return;var had={};
      done((j.results||[]).filter(function(r){return/^PPL/.test(r.feature_code||'')&&zone(r.timezone)}).map(function(r){var starts=r.name.toLowerCase().indexOf(text.toLowerCase())===0;
        return{name:r.name,region:[r.admin1&&r.admin1!==r.name?r.admin1:'',r.country||''].filter(Boolean).join(', '),lat:Math.round(r.latitude*100)/100,lon:Math.round(r.longitude*100)/100,tz:r.timezone,people:r.population||0,worth:Math.log(Math.max(r.population||0,60))/Math.LN10+(r.timezone===here?2.5:0)+(starts?1:0)+(own&&own.how&&apart(own,{lat:r.latitude,lon:r.longitude})<160?2.5:0)}}).sort(function(a,b){return b.worth-a.worth}).filter(function(t){var k=t.name+t.region;if(had[k])return false;return had[k]=true}).slice(0,5))}).catch(function(){if(mine===asked)done(null)})}
  /* Settles there. A town that already has a place of its own in the list is simply that place. */
  function choose(t,how){var known=PLACES.filter(function(p){return!p.town&&apart(p,t)<12})[0];if(own){var i=PLACES.indexOf(own);if(i>=0)PLACES.splice(i,1)}
    if(known){own=null;try{localStorage.removeItem(KEY)}catch(e){}return known}
    own=dress({name:t.name,region:t.region,lat:t.lat,lon:t.lon,tz:t.tz,people:t.people,how:how});seat();keep();measure(own);return own}
  /* The first time, it is worked out without asking. Best is the postal code the television was set up with. Next is roughly where the
     internet connection comes from, which can be a town or two away, and is not believed if its clock differs from the television's, as it
     would through a VPN. Last is the clock alone: the city its time zone is named for. It never moves someone who has chosen a place. */
  var pending=false,AGAIN=600000,land='';
  function alone(){try{var at=JSON.parse(localStorage.getItem('gallery-home-place'));if(at&&!(own&&own.how==='clock'&&at===own.name))return false}catch(e){}return(!own||own.how==='clock')&&!PLACES.some(function(p){return p.home&&!p.town})}
  function offset(z){try{var d=new Date();return Math.round((new Date(d.toLocaleString('en-US',{timeZone:z}))-new Date(d.toLocaleString('en-US',{timeZone:'UTC'})))/60000)}catch(e){return null}}
  function ask(url){return fetch(url).then(function(r){if(!r.ok)throw 0;return r.json()})}
  function first(url,how,fits){return ask(url).then(function(j){var r=(j.results||[]).filter(function(x){return/^PPL/.test(x.feature_code||'')&&zone(x.timezone)&&(!fits||fits(x))})[0];if(!r)throw 0;
    return[{name:r.name,region:[r.admin1&&r.admin1!==r.name?r.admin1:'',r.country||''].filter(Boolean).join(', '),lat:Math.round(r.latitude*100)/100,lon:Math.round(r.longitude*100)/100,tz:r.timezone,people:r.population||0},how]})}
  function set(){return new Promise(function(done,no){if(!Platform.whereabouts)return no();var late=setTimeout(no,4000);try{Platform.whereabouts(function(w){clearTimeout(late);land=w&&/^[A-Z]{2}$/.test(w.country)?w.country:'';if(land&&w.postcode)done(w);else no()})}catch(e){clearTimeout(late);no()}})
    .then(function(w){return first('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(w.postcode)+'&count=5&language=en&format=json&countryCode='+encodeURIComponent(w.country),'tv')})}
  function line(){return ask('https://get.geojs.io/v1/ip/geo.json').then(function(j){var lat=+j.latitude,lon=+j.longitude;if(!j.city||!j.latitude||!isFinite(lat)||!isFinite(lon)||!zone(j.timezone)||offset(j.timezone)!==offset(here)||land&&j.country_code&&j.country_code!==land)throw 0;
    return[{name:String(j.city),region:[j.region&&j.region!==j.city?j.region:'',j.country||''].filter(Boolean).join(', '),lat:Math.round(lat*100)/100,lon:Math.round(lon*100)/100,tz:j.timezone,people:0},'line']})}
  function hour(){return first('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(here.split('/').pop().replace(/_/g,' '))+'&count=10&language=en&format=json','clock',function(r){return r.timezone===here})}
  function locate(anyway,then){if(!anyway&&!alone())return;pending=!own;
    function end(){pending=false;if(window.Weather)Weather.tell();if(then)then()}
    var mine=own;set().catch(line).catch(function(e){if(own)throw e;return hour()}).then(function(r){if(!anyway&&!alone()||own!==mine)return end();var p=choose(r[0],r[1]);Weather.stand(p.name);Sky.stand(p);if(window.Home&&Home.name&&!Home.asleep())Home.refresh();end()}).catch(end).then(function(){
      // Without internet, or with only the clock to go by, it looks again now and then.
      if(!anyway&&alone())setTimeout(locate,AGAIN)})}
  /* A town someone has already chosen elsewhere, in the setup app for instance: {name, lat, lon, tz} and, if known, region and people. It
     counts as their own choice. True if it was taken. Something damaged changes nothing. */
  function take(t){if(!t||typeof t.name!=='string'||!t.name.trim()||t.name.length>80||typeof t.lat!=='number'||typeof t.lon!=='number'||!(Math.abs(t.lat)<=90&&Math.abs(t.lon)<=180)||!zone(t.tz))return false;
    var p=choose({name:t.name.trim(),region:typeof t.region==='string'?t.region.slice(0,80):'',lat:Math.round(t.lat*100)/100,lon:Math.round(t.lon*100)/100,tz:t.tz,people:+t.people||0});Weather.forget(p.name);if(Weather.place()===p)Weather.tell();Weather.stand(p.name);Sky.stand(p);if(window.Home&&Home.name&&!Home.asleep())Home.refresh();return true}
  // Only on a television. On a web page nobody is looked up without asking.
  setTimeout(function(){if(window.Platform&&!Platform.sample)locate()},0);
  // If it was cut short, it goes on where it stopped; and tries again now and then until it is done.
  setTimeout(function(){if(own)measure(own)},20000);setInterval(function(){if(own&&!document.hidden)measure(own)},1800000);
  return{find:find,choose:choose,own:function(){return own},locate:locate,take:take,pending:function(){return pending},apart:apart,listen:function(f){told.push(f)},pace:function(ms){PACE=ms;AGAIN=ms*20}}
})();
