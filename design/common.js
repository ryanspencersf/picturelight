// What Tondo, Edo, Folio, Luna, Terra and Cabinet share.
/* How apps that do not fit are reached, the same in every one of them:
   the next row always shows a little; Down is always more, never another place; the row being chosen holds still and the
   rest goes past it; and whatever gives way to the apps moves with them, on the same spring. */
var Common=(function(){
  'use strict';
  var DAY=86400000,SKY=[[-90,[7,9,18],[2,3,8]],[-18,[10,13,28],[3,4,12]],[-12,[24,28,58],[7,10,28]],[-8,[74,54,92],[16,23,58]],[-5,[168,84,84],[33,44,92]],[-2.5,[232,122,72],[58,74,126]],[0,[250,158,86],[88,106,152]],[3,[252,198,128],[112,142,182]],[8,[246,222,176],[112,160,204]],[16,[214,228,226],[88,150,208]],[30,[190,218,236],[62,130,204]],[90,[180,212,238],[44,112,198]]];
  function mix(a,b,t){return a.map(function(v,i){return v+(b[i]-v)*t})}
  // How large the Moon and Earth are, and where their middle is. One choice for both, so they always hang in the same place.
  var HUNG={size:1450,across:340,down:540},hung={};try{hung=JSON.parse(localStorage.getItem('gallery-home-globe'))||{}}catch(e){}
  Object.keys(HUNG).forEach(function(n){if(!isFinite(hung[n])||hung[n]===null)hung[n]=HUNG[n]});
  /* Marks are drawn to cover equal areas, which makes a narrow one very tall. Here none is taller than a little over its size, so it always has room in
     its tile, and the few that then look light or heavy beside the rest are put right by hand. */
  var WEIGHT={'sample.nba':1.06,'sample.mlb':1.16,'sample.f1':.92,'com.onepeloton-lg':1.04,'com.directv.lg':.96,'com.webos.app.igallery':.94};
  function sized(a,size,tone){var k=size*(WEIGHT[a.id]||1),most=1.14*size*(WEIGHT[a.id]||1);if(a.ready&&a.ratio){var h=k*a.optical/Math.sqrt(a.ratio);if(h>most)k*=most/h}return mark(a,k,tone)}
  // An app as a mark, and the same mark in the other color for when it is chosen.
  function face(a,size,tone,other){return'<span>'+sized(a,size,tone)+'</span><span class="over">'+sized(a,size,other)+'</span>'}
  /* A picture that has to reach the graphics chip comes as a script that calls given(), because a page opened from a file may not use its own
     pictures there. One at a time: asked for, opened, handed on and let go. */
  var wanted={};function given(name,data){var f=wanted[name];delete wanted[name];if(!f)return;var i=new Image();i.onload=function(){f(i);i.src=''};i.onerror=function(){f(null)};i.src=data}
  function fetchPiece(name,then){var s=document.createElement('script');wanted[name]=then;function off(){if(s.parentNode)s.parentNode.removeChild(s)}s.onload=off;s.onerror=function(){off();if(wanted[name]){delete wanted[name];then(null)}};s.src='art/terra/'+name+'.js';document.head.appendChild(s)}
  return{face:face,given:given,piece:fetchPiece,DAY:DAY,mix:mix,hung:hung,mark:sized,
    hang:function(el){['width','height'].forEach(function(n){el.style[n]=hung.size+'px'});el.style.left=hung.across-hung.size/2+'px';el.style.top=hung.down-hung.size/2+'px';
      // Shade under the apps, only if the globe reaches that far.
      Home.stage().classList.toggle('under',hung.across+hung.size/2>1110)},
    // The dials for it. then() is told after every change.
    hangers:function(then){return[['size','size',600,3200,10],['left and right','across',-900,1900,10],['up and down','down',-900,1900,10]].map(function(d){return[d[0],function(){return hung[d[1]]},d[2],d[3],d[4],function(x){if(x===hung[d[1]])return;hung[d[1]]=x;try{localStorage.setItem('gallery-home-globe',JSON.stringify(hung))}catch(e){}then()}]})},
    // Which of the forty Moons it is: 00 is new, 20 is full.
    moon:function(ms){return('0'+Math.round(Sky.moment(ms).moon.phase/9)%40).slice(-2)},
    // The weather outside in a word or two, and how warm it is.
    outside:function(){var w=Weather.sky(),n=Platform.weather(),t=w.unknown?'':{fog:'Fog',rain:'Rain',snow:'Snow'}[w.kind]||(w.told>.8?'Overcast':w.told>.3?'Some clouds':'Clear');return[t,n&&n.degrees!==null&&n.degrees!==undefined?n.degrees+'°':''].filter(Boolean).join(', ')},
    // The color of a clear sky with the Sun this high, from the horizon (0) to overhead (1).
    sky:function(alt,up){for(var i=1;i<SKY.length-1&&alt>SKY[i][0];i++);var a=SKY[i-1],b=SKY[i],t=Math.max(0,Math.min(1,(alt-a[0])/(b[0]-a[0])));return mix(mix(a[1],b[1],t),mix(a[2],b[2],t),up)},
    // The day around one moment: sunrise, sunset, the middle of the day, and what comes next in words.
    day:function(ms){var e=Sky.edges(ms),n=e.rise&&e.set?(e.rise+e.set)/2:ms-(Sky.local(ms).getUTCHours()-12)*3600000;
      function at(x){var d=Sky.local(x);return(d.getUTCHours()%12||12)+':'+('0'+d.getUTCMinutes()).slice(-2)}
      var f=e.rise&&ms<e.rise?['Sunrise',e.rise]:e.set&&ms<e.set?['Sunset',e.set]:['Sunrise',Sky.edges(ms+DAY).rise];return{rise:e.rise,set:e.set,noon:n,next:f[1]?f[0]+' '+at(f[1]):''}},
    tools:function(H,cls){var t=H.el('doors'+(cls?' '+cls:'')),l=[];['Inputs','Settings'].forEach(function(n){var b=document.createElement('button');b.setAttribute('aria-label',n);b.innerHTML=H.icon(n,32);t.appendChild(b);l.push(H.add(b,{grow:1.1}))});return l},
    /* A grid whose rows all stay where they are printed, and a page that moves only as far as it must. Nothing in it waits off the screen. */
    grid:function(H,o){o.peek=o.above=99;o.climbs=false;return H.grid(o)},
    /* Stars round a globe: some hundreds, nearly all faint, a few warm. None inside it, and fewer close to its edge. */
    stars:function(X0,Y0,R){var c=document.createElement('canvas'),x=c.getContext('2d'),a=7,i;c.className='stars';c.width=1920;c.height=1080;function dice(){a=a*16807%2147483647;return a/2147483647}
      for(i=0;i<1100;i++){var X=dice()*1920,Y=dice()*1080,b=Math.pow(dice(),7),d=Math.sqrt((X-X0)*(X-X0)+(Y-Y0)*(Y-Y0))-R-12,warm=dice()<.35;if(d<0)continue;x.globalAlpha=(.20+.80*b)*Math.min(1,d/80);x.fillStyle=warm?'#ffe6c8':'#e4ecff';x.beginPath();x.arc(X,Y,.6+1.25*b,0,7);x.fill()}return c},
    /* For a picture that is not to move at all. Left alone for hours it still has to give the panel a rest, so it wanders by four pixels, one way or
       another every three minutes, over five seconds: too little and too slow to see. */
    still:function(el,how){var n=Math.floor(Date.now()/180000)%4,on=Home.resting;Motion.to(el,on?[[0,0],[4,2],[1,-4],[-4,1]][n]:[0,0],how==='page'||!how?'page':'drift','xy')}};
})();
