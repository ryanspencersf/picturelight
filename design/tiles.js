/* The tiles Cabinet can hold, besides the picture and the apps. Each fills the box it is given and returns {draw, ok, key, stop}, all optional:
   draw() brings it up to date, ok() is OK on the remote, key(back, dir) has the first word on other keys while it is chosen.
   What a television cannot know by itself (a list, a calendar) comes from Tiles.source; until something real fills it, it holds samples. */
var Tiles=(function(){
  'use strict';
  function read(k){try{return JSON.parse(localStorage.getItem('gallery-home-'+k))}catch(e){return null}}
  function keep(k,v){try{localStorage.setItem('gallery-home-'+k,JSON.stringify(v))}catch(e){}}
  function clock(ms){var d=Sky.local(ms);return(d.getUTCHours()%12||12)+':'+('0'+d.getUTCMinutes()).slice(-2)}
  var source={sample:!!Platform.sample,
    list:function(){var l=read('list');return Array.isArray(l)?l:['Water the plants','Call the dentist','Milk, eggs, coffee','Reply to school','Take the trash out'].map(function(t){return{text:t}})},
    saveList:function(l){keep('list',l)},
    today:function(){return[{at:'4:30',text:'Piano lesson'},{at:'7:00',text:'Dinner with Sam'}]}};

  // The time, the day and how warm it is.
  function time(el){el.innerHTML='<span class="clock"></span><span class="side"><b></b><span class="weather"></span></span>';var b=el.querySelector('b');
    return{draw:function(){var d=Sky.local(Date.now()),t=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()]+' '+d.getUTCDate();if(b.textContent!==t)b.textContent=t}}}

  /* The next hours, each on the color its sky will have: the Sun's height that hour, grayed by the cloud, with rain drawn in. From MET Norway, asked once an hour, and not before the first
     picture is up. Without it the hours are still there, with the sky they would have if it stayed clear. */
  function hours(el){var c=document.createElement('canvas'),row=document.createElement('div'),asking=false,born=Date.now();c.width=885;c.height=149;row.className='row';el.appendChild(c);el.appendChild(row);
    function show(l){var x=c.getContext('2d'),w=c.width/6,now=Date.now();l=l.filter(function(h){return h.at>now-1800000}).filter(function(h,i){return i%2===0}).slice(0,6);if(!l.length)return;row.innerHTML='';
      l.forEach(function(h,i){var alt=Sky.moment(h.at).sun.alt,low=Common.sky(alt,.25),high=Common.sky(alt,.95),day=Math.max(.06,Math.min(1,(alt+7)/22)),gray=[168*day,174*day,182*day+8*(1-day)],k=h.rain?.92:Math.max(0,h.cover-.15);low=Common.mix(low,gray,k);high=Common.mix(high,Common.mix(gray,[0,0,0],.18),k);
        var g=x.createLinearGradient(0,0,0,c.height);g.addColorStop(0,'rgb('+high.map(Math.round).join()+')');g.addColorStop(1,'rgb('+low.map(Math.round).join()+')');x.fillStyle=g;x.fillRect(Math.floor(i*w),0,Math.ceil(w)+1,c.height);
        if(h.rain){x.save();x.beginPath();x.rect(i*w,0,w,c.height);x.clip();x.strokeStyle='rgba(235,242,255,'+(.2+.2*day)+')';x.lineWidth=1.500;x.beginPath();for(var n=0;n<(h.rain>1?34:16);n++){var X=(i+Math.random())*w,Y=(n+Math.random())/(h.rain>1?34:16)*(c.height+20)-20;x.moveTo(X,Y);x.lineTo(X-3,Y+15)}x.stroke();x.restore()}
        var m=Common.mix(low,high,.5),bright=(m[0]*.3+m[1]*.59+m[2]*.11)>128,d=Sky.local(h.at).getUTCHours(),s=document.createElement('span');s.className=bright?'dark-ink':'';s.innerHTML='<i></i><b></b>';s.firstChild.textContent=(d%12||12)+(d<12?' am':' pm');s.lastChild.textContent=h.c===null?'':Math.round(Weather.unit()==='C'?h.c:h.c*9/5+32)+'°';row.appendChild(s)})}
    var soon=0,mine=true;function draw(){if(!mine)return;var p=Weather.place(),key=p.lat.toFixed(1)+','+p.lon.toFixed(1),had=read('hours');var good=had&&had.key===key&&Array.isArray(had.list)&&had.list.some(function(h){return h.at>Date.now()+6*3600000});if(good)show(had.list);else{var l=[],i;for(i=0;i<14;i++)l.push({at:Math.ceil(Date.now()/3600000)*3600000+i*3600000,c:null,cover:.1,rain:0});show(l)}
      if(Date.now()-born<8000){clearTimeout(soon);soon=setTimeout(draw,8100);return}if(asking||had&&had.key===key&&Date.now()-had.at<3600000)return;asking=true;
      fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat='+p.lat.toFixed(1)+'&lon='+p.lon.toFixed(1)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){var l=j.properties.timeseries.slice(0,20).map(function(t){var n=t.data.instant.details,s=((t.data.next_1_hours||t.data.next_6_hours||{}).summary||{}).symbol_code||'';return{at:Date.parse(t.time),c:n.air_temperature,cover:n.cloud_area_fraction/100,rain:/heavy/.test(s)?2:/rain|sleet|snow/.test(s)?1:0}});
        keep('hours',{key:key,at:Date.now(),list:l});if(mine)show(l);asking=false}).catch(function(){setTimeout(function(){asking=false},120000)})}
    return{draw:draw,stop:function(){mine=false;clearTimeout(soon)}}}

  /* A list. OK steps into it, Up and Down go through it, OK ticks a line off or puts it back, and Back or Left steps out. What was ticked yesterday is gone today. */
  function list(el){var items=source.list(),day=Math.floor(Date.now()/Common.DAY),at=0,inside=false,top=0,SEEN=5;items=items.filter(function(i){return!i.done||i.done>=day});
    function draw(){top=Math.max(0,Math.min(top,items.length-SEEN));if(at<top)top=at;if(at>=top+SEEN)top=at-SEEN+1;el.innerHTML='';el.classList.toggle('inside',inside);
      if(!items.length){var e=document.createElement('p');e.textContent='All done';e.className='empty';el.appendChild(e);return}
      items.slice(top,top+SEEN).forEach(function(i,n){var p=document.createElement('p');p.className=(i.done?'done ':'')+(inside&&n+top===at?'at':'');p.innerHTML='<i>'+(i.done?'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4.500 4.500L19 7"/></svg>':'')+'</i><span></span>';p.lastChild.textContent=i.text;el.appendChild(p)})}
    return{draw:function(){},first:draw,ok:function(){if(!items.length)return;if(!inside){inside=true;at=0;items.some(function(i,n){if(!i.done){at=n;return true}})}else{if(items[at].done)delete items[at].done;else items[at].done=day;source.saveList(items)}draw()},
      key:function(back,dir){if(!inside)return false;if(back||dir==='Left'){inside=false;draw();return true}if(dir==='Up'||dir==='Down'){at=Math.max(0,Math.min(items.length-1,at+(dir==='Down'?1:-1)));draw()}return true},
      leave:function(){if(inside){inside=false;draw()}}}}

  function today(el){return{draw:function(){el.innerHTML='';source.today().slice(0,2).forEach(function(e){var d=document.createElement('div');d.innerHTML='<b></b><span></span>';d.firstChild.textContent=e.at;d.lastChild.textContent=e.text;el.appendChild(d)})}}}

  // A timer. Each OK is five more minutes, up to an hour, and once more turns it off. It writes once a second, and only while it runs and can be seen.
  function timer(el){var end=+read('timer')||0,tick=0,mine=true;el.innerHTML='<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13.500" r="7.500"/><path d="M12 9.500v4M9.500 3h5"/></svg><b></b>';var b=el.lastChild;
    function draw(){clearTimeout(tick);if(!mine)return;var left=end?Math.ceil((end-Date.now())/1000):0;el.classList.toggle('running',!!end);el.classList.toggle('over',!!end&&left<=0);if(end)b.textContent=left>0?Math.floor(left/60)+':'+('0'+left%60).slice(-2):'Done';if(end&&left>0&&!Home.asleep())tick=setTimeout(draw,1000-(Date.now()%1000)+5)}
    return{draw:draw,ok:function(){var left=end-Date.now();if(end&&(left<=0||left>55*60000))end=0;else end=(end?end:Date.now())+300000;keep('timer',end);draw()},stop:function(){mine=false;clearTimeout(tick)}}}

  function moon(el){el.innerHTML='<div class="moon"></div>';var was='';return{draw:function(){var m=Common.moon(Date.now());if(m!==was){was=m;el.firstChild.style.backgroundImage='url("art/luna/small-'+m+'.webp")'}}}}
  // Today's sky from midnight, at the top, to midnight, with a line for now.
  function sky(el){el.innerHTML='<div class="day"></div><div class="line"></div>';var was='';return{draw:function(){var ms=Date.now(),l=Sky.local(ms),f=(l.getUTCHours()*60+l.getUTCMinutes())/1440,start=ms-f*Common.DAY,key=l.toISOString().slice(0,10)+Sky.here().name;el.lastChild.style.transform='translateY('+(f*(el.offsetHeight-4)).toFixed(1)+'px)';if(key===was)return;was=key;
    var c=document.createElement('canvas'),x=c.getContext('2d'),w=70,n=0,i,j;c.width=w;c.height=360;var im=x.createImageData(w,360),d=im.data;for(j=0;j<360;j++){var alt=Sky.moment(start+(j+.5)/360*Common.DAY).sun.alt;for(i=0;i<w;i++,n+=4){var v=Common.sky(alt,Math.pow(i/w,.8));d[n]=v[0]+Math.random()*2-1;d[n+1]=v[1]+Math.random()*2-1;d[n+2]=v[2]+Math.random()*2-1;d[n+3]=255}}x.putImageData(im,0,0);el.firstChild.innerHTML='';el.firstChild.appendChild(c)}}}
  /* Today's light as one band from midnight to midnight, with a line for now, and what comes next: sunrise or sunset. */
  function daylight(el){el.innerHTML='<canvas width="442" height="75"></canvas><div class="upright"></div><b></b>';var was='',c=el.firstChild,b=el.lastChild;return{draw:function(){var ms=Date.now(),l=Sky.local(ms),f=(l.getUTCHours()*60+l.getUTCMinutes())/1440,start=ms-f*Common.DAY,key=l.toISOString().slice(0,10)+Sky.here().name,next=Common.day(ms).next;
    el.children[1].style.transform='translateX('+(f*(el.offsetWidth-4)).toFixed(1)+'px)';if(b.textContent!==next)b.textContent=next;if(key===was)return;was=key;
    var x=c.getContext('2d'),w=c.width,h=c.height,im=x.createImageData(w,h),d=im.data,i,j,k;for(i=0;i<w;i++){var alt=Sky.moment(start+(i+.5)/w*Common.DAY).sun.alt;for(j=0;j<h;j++){k=(j*w+i)*4;var v=Common.sky(alt,Math.pow(1-j/h,.8));d[k]=v[0]+Math.random()*2-1;d[k+1]=v[1]+Math.random()*2-1;d[k+2]=v[2]+Math.random()*2-1;d[k+3]=255}}x.putImageData(im,0,0)}}}
  return{source:source,make:{daylight:daylight,time:time,hours:hours,list:list,today:today,timer:timer,moon:moon,sky:sky},clock:clock}
})();
