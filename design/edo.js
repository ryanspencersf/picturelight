/* Edo. One of Hiroshige's Hundred Famous Views, always one with the weather outside in it, on a ground of its own ink. The apps are a list beside
   it that goes up under the edge of the page. Left alone, the apps go and the whole sheet hangs in the middle of a wall of that ink, with its title beside it. A print is tall and a
   television is wide, so filling the screen would show a third of it; this shows every print as it was made. */
(function(){
  'use strict';
  var H=window.Home,opt={mark:84,height:150,pitch:182,view:'by the weather'},W=704,TOP=188,HUNG=1000,grid,sheet,near,pan,title,shown='',timer;
  // h: how tall the sheet is for a width of 1920.
  var VIEWS={
    rain:{ground:'#16273f',tone:'#efe3c8',ja:'大はしあたけの夕立',en:'Sudden Shower over Shin-Ōhashi Bridge',year:1857,h:2951},
    clear:{ground:'#23483f',tone:'#f3e8cf',ja:'霞かせき',en:'Kasumigaseki',year:1857,h:2932},
    cloudy:{ground:'#2f2a30',tone:'#eadfca',ja:'廓中東雲',en:'Dawn in the Yoshiwara',year:1857,h:2948},
    night:{ground:'#152547',tone:'#ece4d0',ja:'両国花火',en:'Fireworks at Ryōgoku',year:1858,h:2944},
    moonlight:{ground:'#4f201c',tone:'#f0dfc6',ja:'上野山内月のまつ',en:'The Moon Pine, Ueno',year:1857,h:2968},
    snow:{ground:'#363d40',tone:'#efe6d2',ja:'深川洲崎十万坪',en:'Jūmantsubo Plain, Fukagawa',year:1857,h:2944}};
  function choose(){if(VIEWS[opt.view])return opt.view;var w=Weather.sky(),up=Sky.moment(Date.now()).sun.alt>-6;return w.kind==='rain'||w.kind==='snow'?w.kind:w.kind==='fog'||(w.told===undefined?w.cover:w.told)>.7?'cloudy':up?((w.told||0)>.35?'moonlight':'clear'):'night'}
  function draw(){var id=choose();if(id===shown)return;var v=VIEWS[id],src='art/edo/'+id+'.jpg',i=new Image(),first=!shown;shown=id;
    i.onload=function(){(i.decode?i.decode():Promise.resolve()).catch(function(){}).then(function(){if(shown!==id||H.name!=='edo')return;var d=document.createElement('div');d.className='print';d.style.backgroundImage='url("'+i.src+'")';d.style.height=pan.style.height=v.h*W/1920+'px';Motion.dissolve(pan,d,first?1:900);
      H.css('ground',v.ground);H.css('tone',v.tone);title.innerHTML='<b>'+v.ja+'</b><i>'+v.en+', '+v.year+'</i>';if(!first)grid.redraw();place('page')})};i.onerror=function(){shown=''};i.src=src}
  // How far the list has gone up. The chosen row stands second, so there is always one before it and more after it.
  function most(){return Math.max(0,(grid?Math.ceil(grid.cells.length/3):0)*opt.pitch-(1080-TOP)+34)}
  function shift(){return Math.min(most(),Math.max(0,H.row()-1)*opt.pitch)}
  function place(how){if(!grid)return;var v=VIEWS[shown]||VIEWS.rain,s=shift();Motion.to(grid.el,-s+(H.resting?44:0),how||'page','y');var c=H.stage().classList;c.toggle('gone-up',s>0);c.toggle('at-end',s>=most());
    // It wanders by a few pixels while it hangs, for the panel's sake.
    var k=HUNG/(v.h*W/1920),n=[[0,0],[5,3],[-3,-5],[-5,4]][Math.floor(Date.now()/180000)%4],to=H.resting?[(1920-W*k)/2+n[0],(1080-HUNG)/2+n[1]]:[0,0];if(how==='arrive'&&H.resting)how='glide';Motion.to(sheet,to,how||'page','xy');Motion.to(near,H.resting?k:1,how||'page','scale');title.style.setProperty('--by',(1920+W*k)/2+44-748+'px')}
  H.directions.edo={name:'Edo',grow:1.05,idle:20,
    dials:{'Print':[['view','by the weather',['by the weather'].concat(Object.keys(VIEWS)),function(x){opt.view=x;if(pan&&H.name==='edo')draw()}]],'Apps':[['row height',182,160,240,2,function(x){opt.pitch=x}],['mark size',84,50,110,1,function(x){opt.mark=x}]]},
    start:function(){shown='';Sky.stand(Weather.place());
      grid=Common.grid(H,{columns:3,left:940,width:884,top:function(){return TOP},height:function(){return opt.height},gap:function(){return opt.pitch-opt.height},face:function(a){return Common.face(a,opt.mark,'var(--tone)','var(--ground)')}});
      H.el('edge head');H.el('edge foot');title=H.el('title');H.el('when',H.time);Common.tools(H,'across');sheet=H.el('sheet');near=H.el('near','',sheet);pan=H.el('pan','',near);
      draw();timer=setInterval(function(){if(H.asleep())return;draw();if(H.resting)place('drift')},60000)},
    stop:function(){clearInterval(timer);grid=null},
    lift:function(){return-shift()},focus:function(){place('page')},
    rest:function(){place('arrive')},
    settled:function(){},awake:draw,weather:function(){Sky.stand(Weather.place());draw()},layout:function(){place()}};
})();
