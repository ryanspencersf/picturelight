/* Tondo. The whole of today's sky bent into a ring, the middle of the day at the top, and a bright line that goes round once a day.
   The apps are a second wheel around it. The row being chosen is always the one level with the clock; Down turns the wheel, and past the
   last app comes the first, so nothing is ever far away. */
(function(){
  'use strict';
  var H=window.Home,opt={size:148,pitch:186,mark:64,around:true},X=620,Y=540,R=470,r=250,FIRST=1316,grid,ring,face,hand,next,tools,moving,slots=[],drawn='',timer,left=null,level=0;
  function rows(){return grid?Math.ceil(grid.cells.length/3):0}
  function goes(){return opt.around&&rows()>=7}
  // Where a row stands: 0 is level with the clock. With enough rows the far side of the wheel is out of sight, and that is where a row goes round.
  function slot(n){var s=n-level,N=rows();if(goes()){s=((s%N)+N)%N;if(s>N/2)s-=N}return s}
  function turn(how){if(!grid)return;var c=H.current();if(c&&c.cell)level=c.row;level=Math.max(0,Math.min(rows()-1,level));grid.ranks.forEach(function(k,n){var s=slot(n),dy=s*opt.pitch,far=Math.min(Math.abs(dy),FIRST-X-60),x=Math.sqrt((FIRST-X)*(FIRST-X)-far*far)-(FIRST-X),was=slots[n],unseen=was===undefined||Math.abs(was)>2&&Math.abs(s)>2;
      // The core has moved rows along one line until now; here they move along two.
      if(k.__motion&&k.__motion.to.length===1)k.__motion=null;
      function go(){Motion.to(k,[x,dy-n*opt.pitch],how||'page','xy')}if(unseen)Motion.still(go);else go();slots[n]=s;
      k.style.opacity=[1,.82,.4][Math.abs(s)]||0;k.style.visibility=Math.abs(s)>3?'hidden':''})}
  function draw(){
    var ms=Date.now(),d=Common.day(ms),l=Sky.local(ms),key=[l.getUTCFullYear(),l.getUTCMonth(),l.getUTCDate(),Sky.here().name].join();hand.style.transform='rotate('+(((ms-d.noon)/Common.DAY+1)%1*360).toFixed(3)+'deg)';if(next.textContent!==d.next)next.textContent=d.next;
    if(key===drawn)return;drawn=key;paint(d.noon,key)}
  /* The ring, painted once a day. A color depends only on how high the Sun is and how far out the point lies, so those are worked out once, in a
     table, and the ring's millions of points only look theirs up. It is done a slice at a time, so the remote is never kept waiting. */
  function paint(noon,key){
    var c=document.createElement('canvas'),k=Math.min(2,Math.max(1,(window.devicePixelRatio||1)*(H.scale||1))),w=c.width=c.height=Math.round(2*(R+4)*k),x=c.getContext('2d'),N=1440,OUT=48,STEP=4,t=[],table=new Float32Array(181*STEP*(OUT+1)*3),i,j,o=(R+4)*k,far=(R+1)*k,near=(r-1)*k,y=0;
    for(i=0;i<=N;i++)t.push(Sky.moment(noon+(i/N-(i/N>.5?1:0))*Common.DAY).sun.alt);t[N]=t[0];
    for(i=0;i<181*STEP;i++)for(j=0;j<=OUT;j++){var v=Common.sky(i/STEP-90,Math.pow(j/OUT,.8)),n=(i*(OUT+1)+j)*3;table[n]=v[0];table[n+1]=v[1];table[n+2]=v[2]}
    (function slice(){if(H.name!=='tondo'||drawn!==key||!ring)return;var from=performance.now(),high=Math.round(40*k);
      do{var h=Math.min(high,w-y),im=x.createImageData(w,h),a=im.data,n=0,px,py,q,u,f,alt,m,e,g;for(var jj=0;jj<h;jj++){py=y+jj+.5-o;for(i=0;i<w;i++,n+=4){px=i+.5-o;q=Math.sqrt(px*px+py*py);if(q>far||q<near)continue;
        u=(Math.atan2(px,-py)/(2*Math.PI)+1)%1*N;f=u|0;alt=t[f]+(t[f+1]-t[f])*(u-f);
        // A little chance in which step of the table is taken, so its steps cannot be seen.
        m=((Math.min(180,alt+90)*STEP+Math.random())|0)*(OUT+1);if(m>=181*STEP*(OUT+1))m=(181*STEP-1)*(OUT+1);m=(m+Math.min(OUT,((q/k-r)/(R-r)*OUT+Math.random())|0))*3;if(m<0)m=0;g=(Math.random()+Math.random()-1)*3;e=Math.min(1,far-k-q+.5,q-near-k+.5);
        a[n]=table[m]+g;a[n+1]=table[m+1]+g;a[n+2]=table[m+2]+g;a[n+3]=e<=0?0:255*e}}
        x.putImageData(im,0,y);y+=h}while(y<w&&performance.now()-from<12);
      if(y<w)return void setTimeout(slice,4);Motion.dissolve(ring,c,ring.firstChild?900:260)})()}
  function rest(how){var y=H.resting?[0,10,-10,5][Math.floor(Date.now()/180000)%4]:0;Motion.to(face,y,how||'drift','y')}
  H.directions.tondo={name:'Tondo',grow:1.08,idle:20,
    dials:{'Apps':[['goes round',true,function(x){opt.around=x;slots=[]}],['row height',186,160,240,2,function(x){opt.pitch=x}],['mark size',64,44,90,1,function(x){opt.mark=x}]]},
    start:function(){drawn='';slots=[];left=null;level=0;Sky.stand(Weather.place());face=H.el('face');ring=H.el('ring','',face);hand=H.el('hand','<i></i>',face);var w=H.el('middle','<span class="clock"></span><small></small>',face);next=w.lastChild;tools=Common.tools(H);
      grid=Common.grid(H,{columns:3,left:FIRST-opt.size/2,width:3*opt.pitch-(opt.pitch-opt.size),top:function(){return Y-opt.size/2},height:function(){return opt.size},gap:function(){return opt.pitch-opt.size},face:function(a){return Common.face(a,opt.mark,'#f5f1ea','#0b0b0d')}});
      grid.show=function(how){turn(how)};timer=setInterval(function(){if(H.asleep())return;draw();rest()},30000)},
    stop:function(){clearInterval(timer);grid=null},
    lift:function(){return-level*opt.pitch},
    // The wheel has no end. Right, past the last column, is where the inputs and the settings are, level with whatever is chosen.
    key:function(k,dir){var c=H.current(),n;if(!dir||!c)return false;
      if(c.cell){n=c.n;if(dir==='Up'||dir==='Down'){var N=rows(),to=c.row+(dir==='Down'?1:-1);if(goes())to=(to+N)%N;if(to<0||to>=N)return true;H.focus(grid.cells[Math.min(to*3+n%3,grid.cells.length-1)].info);return true}
        if(dir==='Right'&&(n%3===2||n===grid.cells.length-1)){left=c;H.focus(tools[0]);return true}return false}
      if(dir==='Left'){H.focus(left&&left.el.isConnected?left:grid.cells[Math.min(level*3,grid.cells.length-1)].info);return true}if(dir==='Right')return true;H.focus(tools[dir==='Up'?0:1]);return true},
    focus:function(i){if(i.cell)turn('page')},
    rest:function(){rest('arrive')},settled:function(){turn()},home:function(){turn()},awake:draw,resize:function(){drawn='';if(ring)draw()},weather:function(){Sky.stand(Weather.place());draw()},layout:function(){draw();turn()}};
})();
