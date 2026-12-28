// The sky over one place at one moment: sun, moon, planets, stars and the hills.
// The star and planet arithmetic comes from an earlier project of the author (js/sky.js).
var Sky=(function(){
  'use strict';
  var D=Math.PI/180,here=PLACES[0],LAT=here.lat,LON=here.lon;
  // Local clock time anywhere: how far that place is ahead of UTC at a moment, in milliseconds.
  function ahead(ms){var p={};new Intl.DateTimeFormat('en-US',{timeZone:here.tz,hour12:false,year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(new Date(ms)).forEach(function(x){p[x.type]=+x.value});return Date.UTC(p.year,p.month-1,p.day,p.hour%24,p.minute,p.second)-Math.floor(ms/1000)*1000}
  function local(ms){return new Date(ms+ahead(ms))}
  var PLANETS={
    venus:[0.72333566,0.00677672,3.39467605,181.97909950,131.60246718,76.67984255,0.00000390,-0.00004107,-0.00078890,58517.81538729,0.00268329,-0.27769418],
    earth:[1.00000261,0.01671123,-0.00001531,100.46457166,102.93768193,0,0.00000562,-0.00004392,-0.01294668,35999.37244981,0.32327364,0],
    mars:[1.52371034,0.09339410,1.84969142,-4.55343205,-23.94362959,49.55953891,0.00001847,0.00007882,-0.00813131,19140.30268499,0.44441088,-0.29257343],
    jupiter:[5.20288700,0.04838624,1.30439695,34.39644051,14.72847983,100.47390909,-0.00011607,-0.00013253,-0.00183714,3034.74612775,0.21252668,0.20469106],
    saturn:[9.53667594,0.05386179,2.48599187,49.95424423,92.59887831,113.66242448,-0.00125060,-0.00050991,0.00193609,1222.49362201,-0.41897216,-0.28867794]};
  var SHOWN=[['venus',-4.2],['jupiter',-2.3],['mars',.6],['saturn',.8]];
  function helio(el,T){
    var a=el[0]+el[6]*T,e=el[1]+el[7]*T,I=(el[2]+el[8]*T)*D,L=el[3]+el[9]*T,wp=el[4]+el[10]*T,Om=(el[5]+el[11]*T)*D,w=wp*D-Om,M=((L-wp)%360)*D,E=M+e*Math.sin(M);
    for(var i=0;i<6;i++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
    var xp=a*(Math.cos(E)-e),yp=a*Math.sqrt(1-e*e)*Math.sin(E),cw=Math.cos(w),sw=Math.sin(w),cO=Math.cos(Om),sO=Math.sin(Om),cI=Math.cos(I),sI=Math.sin(I);
    return[(cw*cO-sw*sO*cI)*xp+(-sw*cO-cw*sO*cI)*yp,(cw*sO+sw*cO*cI)*xp+(-sw*sO+cw*cO*cI)*yp,sw*sI*xp+cw*sI*yp]}
  var EPS=23.43928*D;
  function equator(x,y,z){var ye=Math.cos(EPS)*y-Math.sin(EPS)*z,ze=Math.sin(EPS)*y+Math.cos(EPS)*z;return[((Math.atan2(ye,x)/D)+360)%360,Math.atan2(ze,Math.sqrt(x*x+ye*ye))/D]}
  function ecliptic(lon,lat){return equator(Math.cos(lat*D)*Math.cos(lon*D),Math.cos(lat*D)*Math.sin(lon*D),Math.sin(lat*D))}
  function julian(ms){return ms/86400000+2440587.5}
  function sunLon(d){var g=(357.529+.98560028*d)*D;return 280.459+.98564736*d+1.915*Math.sin(g)+.02*Math.sin(2*g)}

  // One moment: at(ra, dec) gives altitude and azimuth in degrees, azimuth from north through east.
  function moment(ms){
    var jd=julian(ms),d=jd-2451545,lst=(280.46061837+360.98564736629*d+LON)%360,sl=Math.sin(LAT*D),cl=Math.cos(LAT*D);
    function at(ra,dec){var H=(lst-ra)*D,sd=Math.sin(dec*D),cd=Math.cos(dec*D),s=sd*sl+cd*cl*Math.cos(H);
      return{alt:Math.asin(s)/D,az:(Math.atan2(-cd*Math.sin(H),sd*cl-cd*sl*Math.cos(H))/D+360)%360}}
    var sl0=sunLon(d),s=ecliptic(sl0,0),sun=at(s[0],s[1]);
    var M=(134.963+13.064993*d)*D,F=(93.272+13.22935*d)*D,El=(297.85+12.190749*d)*D,ml=218.316+13.176396*d+6.289*Math.sin(M)+1.274*Math.sin(2*El-M)+.658*Math.sin(2*El),mb=5.128*Math.sin(F),q=ecliptic(ml,mb),moon=at(q[0],q[1]);
    moon.alt-=.95*Math.cos(moon.alt*D);var phase=(((ml-sl0)%360)+360)%360;moon.phase=phase;moon.lit=(1-Math.cos(phase*D))/2;
    var T=d/36525,e=helio(PLANETS.earth,T);
    var planets=SHOWN.map(function(p){var h=helio(PLANETS[p[0]],T),r=equator(h[0]-e[0],h[1]-e[1],h[2]-e[2]),o=at(r[0],r[1]);o.name=p[0].charAt(0).toUpperCase()+p[0].slice(1);o.mag=p[1];return o});
    return{ms:ms,at:at,sun:sun,moon:moon,planets:planets}}
  // Today's sunrise and sunset, found by walking the day.
  function edges(ms){var l=local(ms),t0=ms-(l.getUTCHours()*3600+l.getUTCMinutes()*60+l.getUTCSeconds())*1000,out={},was;for(var i=0;i<=288;i++){var t=t0+i*300000,a=moment(t).sun.alt+.833;if(was!==undefined&&was<0&&a>=0)out.rise=t-300000*a/(a-was);if(was!==undefined&&was>=0&&a<0)out.set=t-300000*a/(a-was);was=a}return out}

  // Yearly showers: name, peak month and day, nights either side worth watching, meteors an hour at best.
  var SHOWERS=[['Quadrantid',1,3,1,80],['Lyrid',4,22,2,18],['Eta Aquariid',5,6,3,40],['Perseid',8,12,4,90],['Orionid',10,21,3,20],['Leonid',11,17,2,15],['Geminid',12,14,3,120],['Ursid',12,22,2,10]];
  function shower(ms){var d=new Date(ms);for(var i=0;i<SHOWERS.length;i++){var s=SHOWERS[i],gap=Math.abs((d-new Date(d.getFullYear(),s[1]-1,s[2],12))/86400000);if(gap<=s[3]+.6)return{name:s[0],rate:s[4]*(1-gap/(s[3]+2))}}return null}
  function company(m){var worth={Venus:3,Jupiter:2.500,Mars:1.500,Saturn:1.500},up=m.planets.map(function(p){return{name:p.name,alt:p.alt,az:p.az,v:worth[p.name]}}).concat({name:'the Moon',alt:m.moon.alt,az:m.moon.az,v:3*m.moon.lit}).filter(function(b){return b.alt>7&&b.alt<52}),best=null,most=.6;
    up.forEach(function(c){var x=0,y=0,v=0,near=[];up.forEach(function(b){if(Math.abs(((b.az-c.az+540)%360)-180)>48)return;v+=b.v;x+=b.v*Math.sin(b.az*D);y+=b.v*Math.cos(b.az*D);near.push(b)});if(v>most){most=v;best={az:(Math.atan2(x,y)/D+360)%360,who:near.sort(function(a,b){return b.v-a.v})}}});return best}
  function compass(az){return['north','north-east','east','south-east','south','south-west','west','north-west'][Math.round(az/45)%8]}

  /* The skyline, in degrees of altitude, all round. */
  function wave(az,seed,f){var a=az*D,v=0,amp=1,n=0;for(var i=0;i<6;i++){v+=amp*Math.sin(a*f+seed*(i+1)*1.7);n+=amp;f=Math.round(f*2.1);amp*=.52}return v/n}
  function hump(az,c,w,h){var d=Math.abs(((az-c+540)%360)-180);return h*Math.exp(-Math.pow(d/w,1.900))}
  // Between the measured degrees the line bends as land does, instead of running straight from point to point.
  function drawn(list,az){var n=list.length,i=((az%360)+360)%360*n/360,a=Math.floor(i),t=i-a,p=list[(a+n-1)%n],q=list[a%n],r=list[(a+1)%n],s=list[(a+2)%n],m=(r-p)*.42,o=(s-q)*.42;return((2*q-2*r+m+o)*t*t*t+(3*r-3*q-2*m-o)*t*t+m*t+q)/(here.unit||10)}
  function wet(az){var n=here.sea&&here.sea.length;return!!n&&here.sea.charAt(Math.round(((az%360)+360)%360*n/360)%n)==='1'}
  // How much of the view to either side is water, so a shore curves down to it instead of ending in a cliff.
  function shore(az){if(here.sea.indexOf('1')<0)return 0;
    function at(z){var n=here.sea.length,i=((z%360)+360)%360*n/360,f=Math.floor(i),t=i-f;return+here.sea.charAt(f%n)*(1-t)+here.sea.charAt((f+1)%n)*t}
    var n=0;for(var i=-10;i<=10;i++)n+=at(az+i);var w=Math.max(0,Math.min(1,(n/21-.12)/.6));return w*w*(3-2*w)}
  // A measured skyline. Low hills keep their true height; valley walls are eased down so there is still a sky.
  function real(layer,az){
    var w=layer>1?shore(az):0;
    if(layer===3)return -2.7+.7*wave(az,4.4,15)-26*w;
    var list=layer===0?here.far:layer===1?here.mid:here.near,top=[34,34,2.8][layer],h=layer===2?(drawn(list,az-6)+drawn(list,az-3)+drawn(list,az)+drawn(list,az+3)+drawn(list,az+6))/5:drawn(list,az);
    h=Math.max(h,0)*(here.rise||1);return top*(1-Math.exp(-h/top))+(h>.3?Math.min(1,h/2.500)*(.035*wave(az,5+layer,167)+.026*wave(az,11+layer,613)):0)+(layer===2?-.55-22*w:0)}
  function ridge(layer,az){
    return here.ridge?here.ridge(layer,az,wave,hump):real(layer,az)}
  return{stand:function(p){here=p;LAT=p.lat;LON=p.lon},here:function(){return here},local:local,ahead:ahead,wet:wet,moment:moment,edges:edges,compass:compass,company:company,shower:shower,ridge:ridge}
})();
