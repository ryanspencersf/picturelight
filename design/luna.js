/* Luna. Tonight's Moon, close, from NASA's maps. It never changes size or place, on any night, with the apps or without them: only its light
   does, and the face it turns to us. The apps are a list in the dark beside it. Left alone, the whole of it floats to the middle, among stars. */
(function(){
  'use strict';
  var H=window.Home,opt={mark:66,height:140,pitch:172,ahead:0},TOP=190,grid,moon,pan,sky,outside,shown='',timer,ALONE=900;
  // Forty pictures go round the month, nine degrees apart, so any night is within half of that.
  function which(){return Common.moon(Date.now()+opt.ahead*Common.DAY)}
  function say(){var t=Common.outside();if(outside.textContent!==t)outside.textContent=t}
  function hang(){if(moon&&H.name==='luna')Common.hang(moon)}
  function draw(){say();var k=which();if(k===shown)return;var i=new Image(),first=!shown;shown=k;
    i.onload=function(){(i.decode?i.decode():Promise.resolve()).catch(function(){}).then(function(){if(shown!==k||H.name!=='luna')return;var d=document.createElement('div');d.className='disc';d.style.backgroundImage='url("'+i.src+'")';Motion.dissolve(pan,d,first?1:900);
})};i.onerror=function(){shown=''};i.src='art/luna/moon-'+k+'.webp'}
  function most(){return Math.max(0,(grid?Math.ceil(grid.cells.length/3):0)*opt.pitch-(1080-TOP)+34)}
  function shift(){return Math.min(most(),Math.max(0,H.row()-1)*opt.pitch)}
  function place(how){if(!grid)return;var s=shift();Motion.to(grid.el,-s+(H.resting?44:0),how||'page','y');var c=H.stage().classList;c.toggle('gone-up',s>0);c.toggle('at-end',s>=most());Common.still(moon,how)}
  H.directions.luna={name:'Luna',grow:1.22,idle:20,
    dials:{'Moon':[['days ahead',0,0,29,1,function(x){opt.ahead=x;if(pan&&H.name==='luna')draw()}]].concat(Common.hangers(hang)),'Apps':[['others',.56,.3,1,.02,'others'],['row height',172,150,240,2,function(x){opt.pitch=x}],['mark size',66,44,90,1,function(x){opt.mark=x}]]},
    start:function(){shown='';Sky.stand(Weather.place());sky=H.el('night');sky.appendChild(Common.stars(960,540,ALONE/2));moon=H.el('moon');Common.hang(moon);H.el('shade');pan=H.el('pan','',moon);
      grid=Common.grid(H,{columns:3,left:1108,width:720,top:function(){return TOP},height:function(){return opt.height},gap:function(){return opt.pitch-opt.height},face:function(a){return'<span>'+Common.mark(a,opt.mark,'#f4f4f5')+'</span>'}});
      H.el('edge head');H.el('edge foot');outside=H.el('when','<span class="clock"></span><span class="outside"></span>').lastChild;Common.tools(H,'across');draw();timer=setInterval(function(){if(H.asleep())return;draw();Common.still(moon,'drift')},60000)},
    stop:function(){clearInterval(timer);grid=null;pan=sky=null},
    lift:function(){return-shift()},focus:function(){place('page')},
    rest:function(on){place('arrive');pan.style.transform=on?'translate('+(960-Common.hung.across)+'px,'+(540-Common.hung.down)+'px) scale('+(ALONE/Common.hung.size).toFixed(4)+')':''},
    settled:function(){place()},awake:draw,weather:say,layout:function(){place()}};
})();
