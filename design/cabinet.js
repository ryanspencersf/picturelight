/* Cabinet. Everything in its own tile: a picture, the time, whatever else is wanted from tiles.js, and the apps in the same grid below.
   The colors all come from the picture. It is one sheet. Down moves the whole of it, so the row being chosen never leaves its place. Left alone, the
   picture grows out of its tile until it is the screen. */
(function(){
  'use strict';
  var H=window.Home,opt={mark:74,fade:1200,tiles:Platform.sample?'with samples':'useful'},M=64,G=24,C=(1920-2*M-5*G)/6,U=((4*C+3*G)*9/16-3*G)/4,AT=M+4*(U+G),AH=190,grid,sheet,rest,hold,size,wall,frame,parts=[],chosen=null,made='',timer;
  // What goes where: tile, column, row, and how many of each it takes. The picture is always first, and close to the shape of the screen.
  /* A list and a calendar need somebody to fill them. Until there is a way, only the preview shows them, with samples; a television has the Moon, the
     day's light and its own two buttons in their place. */
  var SETS={'with samples':[['picture',0,0,3,3],['time',3,0,2,1],['timer',5,0,1,1],['hours',3,1,3,1],['list',3,2,2,2],['moon',5,2,1,1],['today',0,3,3,1],['tools',5,3,1,1]],
    useful:[['picture',0,0,3,3],['time',3,0,2,1],['timer',5,0,1,1],['hours',3,1,3,1],['moon',3,2,2,2],['daylight',0,3,3,1],['inputs',5,2,1,1],['settings',5,3,1,1]],
    pictures:[['picture',0,0,4,4],['time',4,0,2,1],['moon',4,1,1,2],['sky',5,1,1,2],['inputs',4,3,1,1],['settings',5,3,1,1]]};
  function across(w){return w*C+(w-1)*G}function down(h){return h*U+(h-1)*G}
  function rgb(h){return[1,3,5].map(function(i){return parseInt(h.slice(i,i+2),16)})}
  function css(a){return'rgb('+a.map(Math.round).join()+')'}
  // One picture, one set of colors: the ground darkest, the tiles a step up from it, and the time on the lightest.
  // The picture's own color, made fuller, because an average is always grayer than what it came from.
  function full(c,by,to){var m=(c[0]+c[1]+c[2])/3,o=c.map(function(v){return m+(v-m)*by}),h=(o[0]+o[1]+o[2])/3||1;return o.map(function(v){return Math.max(0,Math.min(255,v*to/h))})}
  function dress(a){var t=rgb(a.tone||'#888888');H.css('ground',css(full(t,2.200,20)));H.css('panel',css(full(t,2,52)));H.css('pale',css(Common.mix(full(t,1.700,170),[250,240,222],.45)));H.css('deep',css(full(t,1.600,24)))}
  function box(t){var d=H.el('box '+t[0]+(t[4]<2?' low':''),'',rest);d.style.left=M+t[1]*(C+G)+'px';d.style.top=M+t[2]*(U+G)+'px';d.style.width=across(t[3])+'px';d.style.height=down(t[4])+'px';return d}
  function button(d,name){var b=document.createElement('button');b.setAttribute('aria-label',name);b.innerHTML=H.icon(name,40);d.appendChild(b);H.add(b,{grow:1.04})}
  // A tile that does something can be chosen; one that only tells is passed over.
  function lay(t){if(t[0]==='picture')return;var d=box(t);if(t[0]==='tools'){button(d,'Inputs');button(d,'Settings');return}if(t[0]==='inputs'||t[0]==='settings')return button(d,t[0]==='inputs'?'Inputs':'Settings');
    if(!Tiles.make[t[0]])return;var part=Tiles.make[t[0]](d);parts.push(part);if(part.first)part.first();if(part.ok){d.classList.add('does');d.setAttribute('aria-label',t[0]);part.info=H.add(d,{grow:1,ok:part.ok})}}
  function draw(){parts.forEach(function(p){p.draw()})}
  function place(how){if(!grid)return;how=how||'page';Motion.to(sheet,H.resting?0:-H.row()*(AH+G),how,'y');Motion.to(hold,H.resting?[-19,-11]:[M,M],how,'xy');Motion.to(size,H.resting?1.02:across(SETS[made][0][3])/1920,how,'scale');Motion.to(rest,H.resting?44:0,how,'y')}
  H.directions.cabinet={name:'Cabinet',pictures:true,grow:1.05,idle:20,
    dials:{'Tiles':[['tiles',opt.tiles,Object.keys(SETS),function(x){if(x===opt.tiles)return;opt.tiles=x;if(H.name==='cabinet')setTimeout(function(){H.go('cabinet')},0)}]],'Apps':[['mark size',74,50,100,1,function(x){opt.mark=x}],['corners',20,0,48,1,'radius','px']]},
    start:function(){made=opt.tiles;parts=[];chosen=null;Sky.stand(Weather.place());H.el('fill ground');sheet=H.el('sheet');rest=H.el('rest','',sheet);SETS[made].forEach(lay);
      grid=Common.grid(H,{parent:rest,columns:6,left:M,width:1920-2*M,top:function(){return AT},height:function(){return AH},gap:function(){return G},face:function(a){return'<span class="plain">'+Common.mark(a,opt.mark,'#f3eee4')+'</span><span class="over">'+Common.mark(a,opt.mark,'#141416')+'</span>'}});
      // Above the rest, because it grows over them.
      hold=H.el('hold','',sheet);size=H.el('size','',hold);wall=H.el('wall','',size);var b=document.createElement('button');b.className='frame';b.setAttribute('aria-label','Gallery');hold.appendChild(b);var f=H.add(b,{grow:1});var p=SETS[made][0];f.el.style.width=across(p[3])+'px';f.el.style.height=down(p[4])+'px';size.style.height=down(p[4])/across(p[3])*1920+'px';draw();
      timer=setInterval(function(){if(!H.asleep())draw()},30000)},
    stop:function(){clearInterval(timer);parts.forEach(function(p){if(p.stop)p.stop()});parts=[];grid=null},
    key:function(k,dir){var i=H.current(),p=parts.filter(function(p){return p.info&&p.info===i})[0];return!!(p&&p.key&&p.key(k==='Escape'||k==='Backspace',dir))},
    picture:function(art,image,pace){var now=H.layer(art,image);dress(art);Motion.dissolve(wall,now,pace(opt.fade));Motion.drift(now,1.05,60);return now},
    lift:function(){return-H.row()*(AH+G)},focus:function(i){parts.forEach(function(p){if(p.leave&&p.info!==i)p.leave()});place('page')},rest:function(){parts.forEach(function(p){if(p.leave)p.leave()});place('arrive')},settled:function(){place()},awake:draw,weather:function(){Sky.stand(Weather.place());draw()},layout:function(){draw();place()}};
})();
