/* Folio. One plant for this time of year, far larger than life, lying on a page. Every app is already printed on that page; the plant lies over most of
   them. Down slides it away and there they all are, at once: nothing to scroll, no second screen. Up brings it back. White by day, dark at night. */
(function(){
  'use strict';
  var H=window.Home,opt={paper:'by daylight',mark:68,pitch:170,plant:'by the date'},grid,plant,size,words,open=false,timer,shown='',here=null;
  /* From which day, what, and what it is doing. w: its width. at: the point that matters most, from 0 to 1, which is where it hangs from and grows
     from when it is left alone. up: how large it is while the apps are up, so a fruit low on its branch still shows. h: height for each unit of width. Nearly all are from one book, Redouté's Choix des plus belles fleurs. */
  var YEAR=[
    {from:[1,8],id:'orange',name:'Oranges',now:'ripe now',w:1180,h:1.288,up:0.80,at:[.60,.60]},
    {from:[1,28],id:'daphne',name:'Daphne',now:'flowering on bare wood',w:830,h:2.189,at:[.50,.26]},
    {from:[2,14],id:'magnolia',name:'Magnolia',now:'in flower now',w:1160,h:1.447,at:[.42,.30]},
    {from:[3,8],id:'anemone',name:'Anemones',now:'in flower now',w:1120,h:1.424,at:[.50,.33]},
    {from:[4,4],id:'crown',name:'Crown imperial',now:'in flower now',w:1160,h:1.489,at:[.47,.42]},
    {from:[5,1],id:'iris',name:'Iris',now:'in flower now',w:1040,h:1.724,at:[.40,.31]},
    {from:[6,1],id:'cherry',name:'Cherries',now:'ripe now',w:1200,h:1.335,up:0.76,at:[.55,.56]},
    {from:[6,26],id:'currant',name:'Red currants',now:'ripe now',w:1240,h:1.270,up:0.78,at:[.50,.52]},
    {from:[7,16],id:'hydrangea',name:'Hydrangea',now:'in flower now',w:1120,h:1.375,at:[.56,.33]},
    {from:[8,12],id:'fig',name:'Figs',now:'ripe now',w:1200,h:1.414,up:0.80,at:[.55,.46]},
    {from:[9,8],id:'grape',name:'Grapes',now:'ripe now',w:1240,h:1.190,at:[.46,.50]},
    {from:[10,6],id:'pomegranate',name:'Pomegranate',now:'ripe now',w:1180,h:1.400,up:0.74,at:[.40,.58]},
    {from:[11,8],id:'oak',name:'Scarlet oak',now:'dropping its acorns',w:1160,h:1.440,up:0.80,at:[.40,.60]},
    {from:[12,4],id:'camellia',name:'Camellia',now:'in flower now',w:1330,h:1.158,at:[.50,.42]}];
  function named(id){return YEAR.filter(function(p){return p.id===id})[0]}
  // South of the line the year is half a turn on.
  function which(){if(named(opt.plant))return named(opt.plant);var d=Sky.local(Date.now()),m=d.getUTCMonth()+1,day=d.getUTCDate();if(Sky.here().lat<0)m=(m+5)%12+1;
    var past=YEAR.filter(function(p){return p.from[0]<m||p.from[0]===m&&p.from[1]<=day});return past[past.length-1]||YEAR[YEAR.length-1]}
  function night(){return opt.paper==='dark'||opt.paper!=='white'&&Sky.moment(Date.now()).sun.alt<-3}
  // More than four rows is more than the page holds; only then does the page itself go up.
  function shift(){return Math.max(0,H.row()-3)*opt.pitch}
  // Where the plant's top edge is: under the apps, out of their way, or with its best point in the middle of the screen.
  function top(){var p=here||which(),tall=p.w*p.h,over=p.at[1]*tall*(1-(p.up||1)),wander=[0,8,-8,4][Math.floor(Date.now()/180000)%4];return H.resting?548-p.at[1]*tall+wander:open?850-over:Math.max(188-over,650-p.at[1]*tall)}
  function place(how){if(!grid)return;var c=H.stage().classList,was=open;open=!H.resting&&H.row()>0;c.toggle('open',open);c.toggle('dark',night());
    var slow=how||(was!==open?'arrive':'page');Motion.to(plant,top(),slow,'y');Motion.to(size,H.resting?1.120:(here&&here.up)||1,slow,'scale');Motion.to(grid.el,-shift(),slow,'y')}
  // One plant is held at a time, and the next is ready before the last one goes.
  function draw(){var p=which();if(p.id===shown)return;var first=!shown,i=new Image();shown=p.id;i.onload=function(){(i.decode?i.decode():Promise.resolve()).catch(function(){}).then(function(){if(shown!==p.id||H.name!=='folio')return;
      function up(){here=p;var d=document.createElement('div');d.className='sheet';d.style.backgroundImage='url("'+i.src+'")';while(size.firstChild){Motion.release(size.firstChild);size.removeChild(size.firstChild)}size.appendChild(d);
        plant.style.width=p.w+'px';plant.style.height=Math.round(p.w*p.h)+'px';plant.style.left=Math.round(1225-p.at[0]*p.w)+'px';size.style.transformOrigin=p.at[0]*100+'% '+p.at[1]*100+'%';words.textContent=p.name+', '+p.now;Motion.still(function(){place()});plant.style.opacity=1;words.style.opacity=''}
      if(first)return up();plant.style.opacity=0;words.style.opacity=0;setTimeout(function(){if(shown===p.id&&H.name==='folio')up()},380)})};i.onerror=function(){shown=''};i.src='art/folio/'+p.id+'.webp'}
  function step(by){var n=YEAR.indexOf(which());opt.plant=YEAR[(n+by+YEAR.length)%YEAR.length].id;draw()}
  H.directions.folio={name:'Folio',grow:1.05,idle:20,
    dials:{'Page':[['plant','by the date',['by the date'].concat(YEAR.map(function(p){return p.id})),function(x){opt.plant=x;if(plant&&H.name==='folio')draw()}],['paper','by daylight',['by daylight','white','dark'],function(x){opt.paper=x}],['hint of the next row',.2,0,1,.02,'hint']],'Apps':[['row height',170,140,220,2,function(x){opt.pitch=x}],['mark size',68,50,90,1,function(x){opt.mark=x}]]},
    extra:[['Next plant',function(){step(1)}],['Plant for today',function(){opt.plant='by the date';draw()}]],
    start:function(){open=false;shown='';here=null;Sky.stand(Weather.place());H.el('fill page');H.el('fill dim');
      grid=Common.grid(H,{columns:7,left:80,width:1564,top:function(){return 62},height:function(){return 112},gap:function(){return 32},face:function(a){return Common.face(a,opt.mark,'currentColor','currentColor')}});
      // Rows are further apart than columns here.
      var lay=grid.layout;grid.layout=function(){lay();grid.cells.forEach(function(c){c.info.box.y=62+c.info.row*opt.pitch});grid.ranks.forEach(function(k,n){k.style.top=n*(opt.pitch-144)+'px'})};grid.layout();
      plant=H.el('plant');size=H.el('size','',plant);words=H.el('when','<span class="clock"></span><small></small>').lastChild;Common.tools(H,'across');draw();
      timer=setInterval(function(){if(H.asleep())return;draw();place(H.resting?'drift':'page')},60000)},
    stop:function(){clearInterval(timer);grid=null},
    // For someone who has gone to look: Left and Right go through the year.
    turns:function(){return true},turn:step,
    lift:function(){return-shift()},focus:function(){place()},rest:function(){place('arrive')},settled:function(){place()},awake:function(){draw();place()},weather:function(){Sky.stand(Weather.place());draw();place()},layout:function(){place()}};
})();
