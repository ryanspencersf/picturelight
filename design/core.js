// The core every theme shares: pictures, clock, focus, the app grid with its menu, idle and launching. A theme draws the rest.
(function(){
  'use strict';
  var stage=document.getElementById('stage'),root=document.documentElement;
  var ICONS={
    Inputs:'<path d="M4 7.500V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1.500M3 12h11M10.500 8.500 14 12l-3.500 3.500"/>',
    Settings:'<path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.600"/><circle cx="8" cy="16" r="2.600"/>'};
  // A picture in its frame: lets the apps go and leaves the picture, where Left and Right turn to others.
  ICONS.Gallery='<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4.500 16.400l4.100-4.200a1.500 1.500 0 0 1 2.150 0L17 18.600"/><path stroke-width="2.700" d="M15.200 9.300h.01"/>';
  var H=window.Home={directions:{},options:{rotate:5,idle:20,grow:1.09},resting:false,bleed:{x:0,y:0},icons:ICONS};
  var def,items=[],current,rotateTimer,idleTimer,soonTimer,opened=null,loads=0,turned=0,misses=0,SINK=44,over=false,asleep=false;

  H.el=function(cls,html,parent){var d=document.createElement('div');d.className=cls;d.innerHTML=html||'';(parent||stage).appendChild(d);return d};
  H.stage=function(){return stage};
  H.icon=function(name,size){return'<svg class="icon" viewBox="0 0 24 24" width="'+size+'" height="'+size+'">'+ICONS[name]+'</svg>'};
  H.css=function(name,value){root.style.setProperty('--'+name,value)};
  H.fit=function(){var f=document.getElementById('frame'),k=Math.min(f.clientWidth/1920,f.clientHeight/1080);
    H.bleed={x:Math.ceil((f.clientWidth/k-1920)/2),y:Math.ceil((f.clientHeight/k-1080)/2)};H.css('bx',H.bleed.x+'px');H.css('by',H.bleed.y+'px');H.scale=k;if(def&&def.resize)def.resize();
    stage.style.transform='translate('+(f.clientWidth-1920*k)/2+'px,'+(f.clientHeight-1080*k)/2+'px) scale('+k+')'};
  window.addEventListener('resize',H.fit);

  /* Focus. Anything a theme adds can be reached with the arrows; the nearest one that way wins, strongly
     preferring what is straight ahead. Boxes are where things belong, so motion never confuses it. */
  H.add=function(el,info){info=info||{};info.el=el;items.push(info);Motion.to(el,1,'lose','scale');
    el.addEventListener('pointerdown',function(e){if(e.button||H.resting||mode)return;H.focus(info);if(info.app&&!info.quick)hold(e)});
    el.addEventListener('pointerup',function(e){if(e.button||H.resting||mode)return;if(info.app&&!info.quick)release();else ok()});
    ['pointerleave','pointercancel'].forEach(function(n){el.addEventListener(n,letGo)});
    el.addEventListener('contextmenu',function(e){e.preventDefault()});return info};
  H.box=function(el){var x=0,y=0,w=el.offsetWidth,h=el.offsetHeight;while(el&&el!==stage){x+=el.offsetLeft;y+=el.offsetTop;el=el.offsetParent}return{x:x,y:y,w:w,h:h}};
  H.measure=function(){items.forEach(function(i){if(!i.cell)i.box=H.box(i.el)})};
  function toward(dir){
    var a=current.box,best,least=1e9,flat=dir==='Left'||dir==='Right',sign=dir==='Left'||dir==='Up'?-1:1;
    items.forEach(function(i){if(i===current||i.off)return;var b=i.box;
      var ahead=flat?(sign>0?b.x-(a.x+a.w):a.x-(b.x+b.w)):(sign>0?b.y-(a.y+a.h):a.y-(b.y+b.h));
      if(ahead<-8)return;
      var aside=flat?Math.max(0,b.y-(a.y+a.h),a.y-(b.y+b.h)):Math.max(0,b.x-(a.x+a.w),a.x-(b.x+b.w));
      var skew=flat?Math.abs((b.y+b.h/2)-(a.y+a.h/2)):Math.abs((b.x+b.w/2)-(a.x+a.w/2));
      // Left and right stay in their row: moving sideways never jumps to another line.
      if(flat&&aside>0)return;
      var cost=ahead+aside*3+skew*.35;if(cost<least){least=cost;best=i}});
    return best}
  H.focus=function(i){if(!i)return;if(current&&current!==i){current.el.classList.remove('focus');Motion.to(current.el,1,'lose','scale')}current=i;i.el.classList.add('focus');Motion.to(i.el,H.settled?1:size(i),'gain','scale');if(def.focus)def.focus(i);watch()};
  /* Anything as large as the screen that should follow a move waits for it to finish, so it never shares the television with
     the rows. Moving again puts it off again; the picture coming or going brings it at once. */
  var calmTimer;H.calm=function(f){clearTimeout(calmTimer);if(H.resting||!def.first||!current)return f();calmTimer=setTimeout(f,300)};
  // Heavy work that nobody is waiting for, such as the full picture taking the small one's place, keeps out of the way of the remote.
  var pressed=0;document.addEventListener('keydown',function(){pressed=Date.now()},true);
  H.quietly=function(f){var left=700-(Date.now()-pressed);if(left<=0)return f();setTimeout(function(){H.quietly(f)},left+20)};
  // Back on the first row, in the same column.
  H.home=function(){if(current&&current.cell&&current.row)H.focus(grid.cells[current.n%grid.o.columns].info);else H.focus(current)};
  function size(i){return i.source?1:i.grow||H.options.grow}
  // The focused tile grows as the row rises, so the two land together.
  H.land=function(){if(current)Motion.to(current.el,size(current),'arrive','scale')};
  H.current=function(){return current};H.items=function(){return items};H.row=function(){return current&&current.cell?current.row:0};

  /* The app grid. Tiles are placed by transform, so when one moves or goes, its neighbors glide to their new places.
     o: parent, columns, left, top(), width, height(), gap(), face(app), peek (rows shown below the focused one),
     climbs (the grid itself moves; otherwise the theme moves the page around it). */
  var grid=null;
  H.grid=function(o){
    var g=grid={o:o,cells:[],ranks:[],el:H.el('grid','',o.parent)};
    // Each row is one element, so a row comes or goes as one thing and never tile by tile.
    function rank(r){while(g.ranks.length<=r)g.ranks.push(H.el('rank','',g.el));return g.ranks[r]}
    function face(app){return app.fixed?'<span class="source-name"><b></b><small></small></span>':o.face(app)}
    function dress(b,app){b.innerHTML=face(app);if(app.fixed){b.querySelector('b').textContent=app.name;b.querySelector('small').textContent=app.port||''}}
    function cell(app){var c=H.el('cell','',g.el),b=document.createElement('button');b.className=app.fixed?'tile source':'tile';b.setAttribute('aria-label',app.name);dress(b,app);c.appendChild(b);var i=H.add(b,{app:app,cell:c,source:!!app.fixed});return{app:app,el:c,info:i}}
    g.build=function(){unwatch();var id=current&&current.cell&&current.app.id;g.cells.forEach(function(c){items.splice(items.indexOf(c.info),1);c.el.remove()});g.cells=Apps.list().map(cell);def.first=g.cells[0].info;Motion.still(function(){g.layout()});
      if(id){var again=g.cells.filter(function(c){return c.app.id===id})[0]||g.cells[0];current=null;H.focus(again.info)}watch()};
    g.layout=function(){var C=o.columns,gap=o.gap(),h=o.height(),w=(o.width-(C-1)*gap)/C,top=o.top();g.pitch=h+gap;g.el.style.left=o.left+'px';g.el.style.top=top+'px';g.el.style.width=o.width+'px';
      g.cells.forEach(function(c,n){var x=n%C*(w+gap),y=Math.floor(n/C)*(h+gap);var home=rank(Math.floor(n/C));if(c.el.parentNode!==home)home.appendChild(c.el);c.info.n=n;c.info.row=Math.floor(n/C);c.info.box={x:o.left+x,y:top+y,w:w,h:h};c.el.style.width=w+'px';c.el.style.height=h+'px';Motion.to(c.el,[x,y],'arrange','xy')});g.show()};
    g.redraw=function(){g.cells.forEach(function(c){if(!c.app.fixed)dress(c.info.el,c.app)});g.layout()};
    /* Four rows at most, so the top of the picture stays clear however many apps there are. The rows still to come wait
       just past the foot of the screen, already drawn, and slide in with the rest: nothing has to fade while it moves. */
    g.show=function(how){var r=H.row(),last=r+(o.peek||0),wait=Math.max(0,Math.ceil(1080+H.bleed.y+16-o.top()-((o.peek||0)+1)*g.pitch));
      g.ranks.forEach(function(k,n){k.classList.toggle('away',n<r-(o.above||3));k.classList.toggle('far',n>last+1);Motion.to(k,n>last?wait:0,how||'page','y')})};
    g.climb=function(how){if(o.climbs)Motion.to(g.el,-H.row()*g.pitch+(H.resting?SINK:0),how||'page','y');if(!H.resting||H.settled)g.show(how)};
    g.lift=function(){return o.climbs?-H.row()*g.pitch:def.lift?def.lift():0};
    g.build();return g};

  /* Hold OK, or the mouse or a finger, on an app for its menu. A short press opens the app, when the key comes up. */
  var HOLD=550,holdTimer=0,mode='',before=0,menu,choices=[],choice=0,noteTimer;
  function hold(){if(holdTimer||mode)return;Motion.press(current.el,size(current));clearTimeout(idleTimer);
    holdTimer=setTimeout(function(){holdTimer=0;Motion.to(current.el,size(current),'gain','scale');if(current.cell)ask();else ok()},HOLD)}
  function letGo(){if(!holdTimer)return;clearTimeout(holdTimer);holdTimer=0;Motion.to(current.el,size(current),'gain','scale');H.wake()}
  function release(){if(!holdTimer)return;letGo();ok()}
  H.say=function(text,ms){var n=document.getElementById('note');n.textContent=text;n.className='on';clearTimeout(noteTimer);if(ms!==0)noteTimer=setTimeout(function(){n.className=''},ms||4500)};
  function hush(){clearTimeout(noteTimer);document.getElementById('note').className=''}
  function choose(at,list){choices=list;choice=0;menu.innerHTML='';choices.forEach(function(c,i){var b=document.createElement('button');b.textContent=c[0];b.addEventListener('pointerup',function(e){e.stopPropagation();choice=i;take()});menu.appendChild(b)});
    var tall=choices.length*66+20,below=at.y+at.h+22+tall<1050,x=Math.max(60,Math.min(1920-60-420,at.x+at.w/2-210));
    menu.style.left=x+'px';menu.style.top=(below?at.y+at.h+22:at.y-22-tall)+'px';menu.style.transformOrigin=(at.x+at.w/2-x)+'px '+(below?'-10px':tall+10+'px');become('menu');mark()}
  function devices(){var l=Apps.inputs();if(!l.length)return H.say('No devices are turned on.');choose(current.box,l.map(function(a){return[a.name+(a.port?', '+a.port:''),function(){launch(a,current.box,0)}]}))}
  function ask(){
    var a=current.app,n=Apps.hidden().length;if(a.fixed&&!n)return H.say(a.name+' always stays first.');
    var b=current.box;choose({x:b.x,y:b.y+grid.lift(),w:b.w,h:b.h},(a.fixed?[]:[['Move',startMove],['Hide '+a.name,hide]]).concat(n?[[n===1?'Show 1 hidden app':'Show '+n+' hidden apps',bringBack]]:[]))}
  function mark(){[].forEach.call(menu.children,function(b,i){b.classList.toggle('focus',i===choice)})}
  function become(next){mode=next;if(next)unwatch();else{watch();if(stale)setTimeout(function(){H.rearrange()},300)}stage.classList.toggle('asking',mode==='menu');stage.classList.toggle('moving',mode==='move');if(!mode)H.wake();else clearTimeout(idleTimer)}
  function take(){var f=choices[choice][1];become('');f()}
  function startMove(){before=current.n;current.cell.classList.add('lifted');become('move');Motion.to(current.el,size(current)+.05,'gain','scale');H.say(touch?'Swipe to move it. Tap to keep it there.':'Arrows move it. OK keeps it there, Back undoes.',0)}
  function put(to){var c=grid.cells.splice(current.n,1)[0];grid.cells.splice(to,0,c);grid.layout();if(def.focus)def.focus(current)}
  function shift(dir){var C=grid.o.columns,n=current.n,first=grid.cells.filter(function(c){return c.app.fixed}).length,last=grid.cells.length-1,to=n+(dir==='Right'?1:dir==='Left'?-1:dir==='Down'?C:-C);
    if(dir==='Down'&&to>last&&Math.floor(last/C)>Math.floor(n/C))to=last;if(to<first&&dir==='Up'&&n>=C)to=first;if(to<first||to>last)return;put(to)}
  function endMove(keepIt){if(mode!=='move')return;if(!keepIt)put(before);else Apps.arrange(grid.cells.filter(function(c){return!c.app.fixed}).map(function(c){return c.app.id}));
    current.cell.classList.remove('lifted');Motion.to(current.el,size(current),'gain','scale');become('');hush()}
  function hide(){
    if(grid.cells.filter(function(c){return!c.app.fixed}).length<2)return H.say('Home needs at least one app.');
    var c=grid.cells[current.n],n=current.n;Apps.hide(c.app.id);grid.cells.splice(n,1);items.splice(items.indexOf(c.info),1);
    c.info.el.classList.remove('focus');Motion.to(c.info.el,.55,'lose','scale');c.el.classList.add('gone');setTimeout(function(){c.el.remove()},220);
    // The gap closes as it shrinks, and focus is already on whatever slides into its place.
    current=null;def.first=grid.cells[0].info;grid.layout();H.focus(grid.cells[Math.min(n,grid.cells.length-1)].info);H.wake();H.say(c.app.name+' is hidden. Hold '+(touch?'':'OK ')+'on any app to bring it back.',6000)}
  function bringBack(){var back=Apps.unhide(),at=current&&current.app.id;grid.build();
    grid.cells.forEach(function(c){if(back.indexOf(c.app.id)<0)return;Motion.still(function(){Motion.to(c.info.el,.6,'gain','scale')});Motion.to(c.info.el,1,'arrive','scale');c.el.classList.add('gone');void c.el.offsetWidth;c.el.classList.remove('gone')});
    var first=grid.cells.filter(function(c){return c.app.id===back[0]})[0];H.focus((first||grid.cells[0]).info);H.say(back.length===1?first.app.name+' is back.':back.length+' apps are back.')}
  H.bringBack=function(){if(grid&&Apps.hidden().length)bringBack()};
  // Apps or devices that come and go while something is being chosen wait until it is done.
  var stale=false;
  H.rearrange=function(){if(!grid)return;if(mode||holdTimer||opened||asleep){stale=true;return}stale=false;grid.build();if(def.used)def.used()};
  Platform.onApps(function(){H.rearrange()});Platform.onInputs(function(){H.rearrange()});

  /* The live picture of a device. One at a time: the one chosen, or else the one underneath or the first that is on,
     and only while its row is in view. The TV draws it behind the page, so it goes before anything there moves far. */
  var watching=null,watchTimer=0;
  function unwatch(){clearTimeout(watchTimer);watchTimer=0;if(!watching)return;var w=watching;watching=null;Platform.stopPreview();w.el.classList.remove('live')}
  // From places as {id, el, live, chosen}. A chosen device is always tried: the TV can be slow to say one has woken.
  H.spot=function(l){var can=function(x){return Platform.shows?Platform.shows(x.id):true};l=l.filter(can);return l.filter(function(x){return x.chosen})[0]||l.filter(function(x){return x.live||can(x)==='under'})[0]||null};
  H.devicePlaces=function(){return grid.cells.filter(function(c){return c.app.fixed}).map(function(c){return{id:c.app.id,el:c.info.el,live:c.app.live,chosen:c.info===current}})};
  function watch(){
    var spot=null;if(!H.resting&&!mode&&!opened&&!asleep&&!Settings.isOpen()&&grid){
      if(def.window)spot=def.window();else if(H.row()===0)spot=H.spot(H.devicePlaces())}
    if(watching&&spot&&watching.id===spot.id&&watching.el===spot.el)return;unwatch();
    if(spot)watchTimer=setTimeout(function(){watching=spot;Platform.preview(spot.id,spot.el)},600)}
  H.watch=watch;
  function stop(){letGo();if(mode==='move')endMove(true);else if(mode)become('')}

  /* Pictures. The next one comes from the shared collection. A small version shows first and the full one
     takes its place once it has loaded, and only one full picture is ever on its way. */
  var went=0,seen=[],at=-1,showing=null,full=null;
  function sharp(){var w=1920*(H.scale||1)*(window.devicePixelRatio||1);return w>2300?3840:w>1400?1920:1280}
  function fetchPicture(url,done,failed){var i=new Image();i.onload=function(){(i.decode?i.decode():Promise.resolve()).then(ready,ready)};function ready(){done(i)}i.onerror=failed;i.src=url;return i}
  H.show=function(step,quick){
    if(!def.picture)return step&&def.next?def.next():undefined;
    if(step<0)at=Math.max(0,at-1);else if(step>0||at<0){if(at<seen.length-1)at++;else{seen.push(Collection.next());if(seen.length>60)seen.shift();at=seen.length-1}}
    var art=showing=seen[at],load=++loads,theme=def;if(full){full.onload=full.onerror=null;full.src='';full=null}
    // One picture can be missing. Several in a row means there is no internet yet, so wait for it and keep them all.
    function gone(){if(++misses>3){misses=0;Collection.forgive();clearTimeout(rotateTimer);rotateTimer=setTimeout(function(){if(def.picture)H.show(1)},20000);return}Collection.forget(art);seen=seen.filter(function(x){return x!==art});at=Math.min(at,seen.length-1);if(load===loads)H.show(1)}
    fetchPicture(pictureAt(art,960),function(small){misses=0;if(load!==loads||theme!==def)return;art.ratio=small.naturalWidth/small.naturalHeight;
      var layer=def.picture(art,small,function(ms){return quick?Math.min(700,ms):ms});
      owed=pictureAt(art,sharp())===small.src?null:{art:art,layer:layer};
      // Just after a change of theme the small one serves a little longer, until what was there before has been let go.
      finer(Math.max(0,2000-(Date.now()-went)))},gone);
    H.schedule()};
  /* The full picture is asked for only while Home can be seen. Out of sight it would cost thirty megabytes and half a second of
     work just as the app that was opened needs both; it is owed, and comes soon after Home is next looked at.
     Putting a 4K picture up holds the television for a second. So behind the apps a picture of half that size does, which nobody can tell
     apart there, and the whole of it comes once the apps have gone and nobody is pressing anything. */
  var owed=null,finerTimer=0;
  function best(a){var big=pictureAt(a,sharp()),half=pictureAt(a,Math.min(1920,sharp()));return H.resting||half===big?big:half}
  function finer(ms){clearTimeout(finerTimer);if(!owed||document.hidden||asleep)return;finerTimer=setTimeout(function(){H.quietly(function(){var o=owed;if(!o||document.hidden||asleep||full||!o.layer.isConnected)return;var url=best(o.art),last=url===pictureAt(o.art,sharp());if(url===o.up)return;
    full=fetchPicture(url,function(big){full=null;if(owed!==o)return;o.up=url;if(last)owed=null;sharpen(o.layer,big);if(!last&&H.resting)finer(900)},function(){full=null})})},ms)}
  /* The full picture takes the small one's place only while the remote is quiet. What was decoded is not kept for long, so it is decoded
     again first, out of the way, and put up at once: otherwise the television would have to do it in the middle of a frame. */
  function sharpen(layer,big){H.quietly(function(){if(!layer.isConnected)return;(big.decode?big.decode():Promise.resolve()).then(up,up);
    function up(){if(!layer.isConnected)return;if(Date.now()-pressed<700)return sharpen(layer,big);layer.style.backgroundImage='url("'+big.src+'")'}})}
  // A picture as a layer: cropped around its focal point, with a little cut from scans that show their paper.
  H.layer=function(art,image){var d=document.createElement('div');d.className='picture';d.style.backgroundImage='url("'+image.src+'")';d.style.backgroundPosition=art.at;if(art.trim){d.style.top=d.style.left=-art.trim+'%';d.style.width=d.style.height=100+2*art.trim+'%'}return d};
  // A changed choice keeps the picture that is up if it still belongs.
  H.rechoose=function(){if(def.picture&&showing&&!Collection.keeps(showing)){seen.length=at+1;H.show(1,true)}};
  H.schedule=function(){clearTimeout(rotateTimer);if(H.options.rotate&&!asleep)rotateTimer=setTimeout(function(){if(mode||document.hidden)H.schedule();else H.show(1)},H.options.rotate*60000)};

  H.wake=function(){clearTimeout(idleTimer);clearTimeout(soonTimer);if(H.resting||!H.options.idle||mode||opened||asleep||Settings.isOpen())return;
    idleTimer=setTimeout(function(){H.rest(true)},H.options.idle*1000);
    if(def.soon)soonTimer=setTimeout(function(){def.soon()},Math.max(0,H.options.idle-4)*1000)};
  /* Going to the picture and back is one path travelled both ways. A theme moves its own parts in rest();
     once they are out of sight, settled() puts everything back as it should next be seen. */
  var settleTimer,since=0;H.settled=false;H.browsing=false;
  H.rest=function(on,browse){if(on===H.resting)return;if(on){stop();unwatch()}
    clearTimeout(settleTimer);H.resting=on;if(on)finer(1100);if(on){since=Date.now();H.browsing=!!browse}
    stage.classList.toggle('resting',on);if(grid&&grid.o.climbs)grid.climb('arrive');if(def.rest)def.rest(on);if(!on)H.land();H.settled=false;Motion.flow(on);H.wake();
    if(!on)watch();
    if(on)settleTimer=setTimeout(function(){H.settled=true;Motion.still(function(){H.home();if(def.settled)def.settled();if(grid)grid.climb()})},700)};

  // Left and Right belong to the apps. They turn pictures only for someone who went to the picture to look at it;
  // when the apps have gone by themselves, or the screensaver is up, every key brings them back.
  H.turns=function(){return H.resting&&H.browsing&&!!(def.picture||!def.turns||def.turns())};

  /* Opening. The app's color covers the screen at once and stays until the device says it has opened, or has not. */
  function launch(app,box,lift,resume){
    if(app.id==='com.webos.app.igallery'&&Platform.sample)return H.rest(true,true);
    var l=document.getElementById('launch'),m=document.getElementById('launch-mark');
    clearTimeout(idleTimer);unwatch();opened=app;
    l.className='fill';m.className='';l.style.background=app.plate;
    l.style.transform='translate('+(box.x+H.bleed.x)+'px,'+(box.y+lift+H.bleed.y)+'px) scale('+box.w/(1920+2*H.bleed.x)+','+box.h/(1080+2*H.bleed.y)+')';void l.offsetWidth;
    m.innerHTML=window.mark(app,300,'brand');l.className='fill on';m.className='on';l.style.transform='none';Platform.open(app.id,resume)}
  function lower(){opened=null;document.getElementById('launch-mark').className='';document.getElementById('launch').className='fill done'}
  H.leave=function(){if(!opened)return;lower();if(def.used)def.used();if(stale)H.rearrange();watch();H.wake()};
  H.landed=H.leave;
  H.failed=function(text){if(!opened)return;var name=opened.name;lower();H.say(text||name+' did not open. Try again.');watch();H.wake()};
  function ok(){var i=current,name=i.el.getAttribute('aria-label');
    if(name==='Gallery'){Motion.press(i.el,size(i));setTimeout(function(){Motion.to(i.el,1,'gain','scale');if(i===current)H.rest(true,true)},110);return}
    if(!i.cell){Motion.press(i.el,size(i));setTimeout(function(){if(i===current)Motion.to(i.el,size(i),'gain','scale')},90)}
    if(name==='Settings'){unwatch();return Settings.open(function(){watch();H.wake()})}if(name==='Inputs')return devices();
    if(i.app)launch(i.app,i.box,grid?grid.lift():0,i.resume);else if(i.ok)i.ok();H.wake()}

  document.addEventListener('keydown',function(e){
    if(e.target.closest&&e.target.closest('#dials,#hint')||e.metaKey||e.ctrlKey||e.altKey||Settings.isOpen())return;
    var k=e.keyCode===461?'Escape':e.key,named=THEMES.key(k);
    // Channel up and down go through the themes.
    var turn={33:1,34:-1,427:1,428:-1}[e.keyCode];if(turn&&!mode&&!opened){e.preventDefault();return H.pick(THEMES.next(def===H.directions[H.name]?H.name:'',turn))}
    if(named&&!mode)return H.pick(named);
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Escape','Backspace'].indexOf(k)<0)return;
    e.preventDefault();var back=k==='Escape'||k==='Backspace',dir=k.slice(0,5)==='Arrow'?k.slice(5):'';
    if(opened)return back&&Platform.sample?H.leave():undefined;
    if(Motion.spent(e))return;
    if(mode==='menu'){if(back)become('');else if(dir==='Down')choice=Math.min(choices.length-1,choice+1);else if(dir==='Up')choice=Math.max(0,choice-1);else if(k==='Enter'&&!e.repeat)return take();return mark()}
    if(mode==='move'){if(dir)return shift(dir);if(!e.repeat)return endMove(!back);return}
    // Any key brings the apps back, except Left and Right for someone who came here to look.
    if(H.resting){
      // Held down, it turns at a pace each picture can be seen and loaded at.
      if(H.turns()&&(dir==='Left'||dir==='Right')){if(e.repeat&&Date.now()-turned<900)return;turned=Date.now();return def.turn?def.turn(dir==='Right'?1:-1):H.show(dir==='Right'?1:-1,true)}
      Motion.woke(e);return H.rest(false)}
    if(k==='Enter'){if(e.repeat)return;if(current.app&&!current.quick)return hold();return ok()}
    letGo();H.wake();
    if(def.key&&def.key(k,dir))return;
    if(dir)return H.focus(toward(dir));
    // Back returns to whatever is running underneath, if anything is; otherwise it goes to the picture.
    if(back){if(over&&current.cell)return Platform.back&&Platform.back();H.rest(true,true)}});
  document.addEventListener('keyup',function(e){if(e.key==='Enter')release()});
  window.addEventListener('blur',letGo);
  /* A remote that points always trembles in the hand, and drops when the arm does. So only a real sweep of it counts as asking
     for the apps: a sixth of the screen from where it was half a second ago. Someone who chose the picture keeps it until they click,
     turn the wheel or press a key. */
  var trail=[];H.waved=function(e){var n=Date.now(),a;trail=trail.filter(function(t){return n-t[2]<500});trail.push([e.clientX,e.clientY,n]);a=trail[0];var far=Math.sqrt(Math.pow(e.clientX-a[0],2)+Math.pow(e.clientY-a[1],2))>320*(H.scale||1);if(far)trail=[];return far};
  document.addEventListener('mousemove',function(e){if(e.target.closest&&!e.target.closest('#dials')&&Math.abs(e.movementX)+Math.abs(e.movementY)>6){if(!H.resting)H.wake();else if(!H.browsing&&Date.now()-since>1000&&!touch&&H.waved(e))H.rest(false)}});

  /* Touch: a swipe is an arrow, a tap chooses, a held finger opens the menu. */
  var touch=false,start=null,frame=document.getElementById('frame');
  function key(name){document.dispatchEvent(new KeyboardEvent('keydown',{key:name,bubbles:true}));document.dispatchEvent(new KeyboardEvent('keyup',{key:name,bubbles:true}))}
  frame.addEventListener('pointerdown',function(e){touch=e.pointerType==='touch';start={x:e.clientX,y:e.clientY,mode:mode,rest:H.resting}},true);
  frame.addEventListener('pointermove',function(e){if(start&&holdTimer&&Math.abs(e.clientX-start.x)+Math.abs(e.clientY-start.y)>14)letGo()},true);
  frame.addEventListener('pointerup',function(e){if(!start)return;var s=start,dx=e.clientX-s.x,dy=e.clientY-s.y,far=Math.max(Math.abs(dx),Math.abs(dy));start=null;
    if(Settings.isOpen())return;
    if(far>34&&touch){letGo();e.stopPropagation();return key(Math.abs(dx)>Math.abs(dy)?(dx>0)===(s.mode==='move')?'ArrowRight':'ArrowLeft':(dy>0)===(s.mode==='move')?'ArrowDown':'ArrowUp')}
    if(s.rest&&Date.now()-since>400){e.stopPropagation();return H.rest(false)}
    if(s.mode==='move'){e.stopPropagation();return endMove(true)}
    if(s.mode==='menu'&&mode==='menu'&&!e.target.closest('#menu')){e.stopPropagation();become('')}},true);

  /* Called by the device. enter: Home has come into view; over: something is running underneath; last: the app that was
     used last, which takes the focus. picture: Home is standing in for the screensaver. hidden: Home is out of sight. */
  function rouse(){if(!asleep)return;asleep=false;stage.classList.remove('asleep');if(def.awake)def.awake();tick();H.schedule()}
  H.enter=function(o){o=o||{};over=!!o.over;rouse();finer(1200);if(opened)lower();if(Settings.isOpen())Settings.close(true);stop();if(stale)H.rearrange();if(def.used)def.used();
    var c=grid&&grid.cells.filter(function(x){return x.app.id===o.last})[0],i=c?c.info:def.first;
    if(H.resting){H.settled=true;Motion.still(function(){H.focus(i)});H.rest(false)}else H.focus(i);if(def.home)def.home();H.wake()};
  H.picture=function(){over=false;rouse();finer(300);if(opened)lower();if(Settings.isOpen())Settings.close(true);stop();H.browsing=false;if(stale)H.rearrange();if(H.resting)Motion.flow(true);else H.rest(true)};
  H.hidden=function(){if(asleep)return;stop();unwatch();asleep=true;stage.classList.add('asleep');[idleTimer,soonTimer,rotateTimer,settleTimer,finerTimer].forEach(clearTimeout);loads++;if(full){full.onload=full.onerror=null;full.src='';full=null}Motion.halt();if(def.asleep)def.asleep()};
  H.asleep=function(){return asleep};

  /* Ink. White is the rule. A soft edge is added where white reads poorly. Only the top row, which goes when the apps
     go, may turn near-black, and only where white all but disappears; everything in that row turns together.
     behind: brightness from 0 to 1 at each place; shade: how much black lies over it; may: whether it may turn. */
  H.ink=function(els,behind,shade,may){els=[].concat(els).filter(Boolean);var l=[].concat(behind).filter(function(x){return x!==undefined}).map(function(x){return x*Math.pow(1-(shade||0),2.200)});if(!els.length||!l.length)return;
    function white(x){return 1.050/(x+.050)}
    var mean=l.reduce(function(a,b){return a+b},0)/l.length,on=!!may&&white(mean)<(els[0].classList.contains('inked')?2.300:2),poor=white(Math.max.apply(0,l))<3;
    els.forEach(function(e){e.classList.toggle('inked',on);e.classList.toggle('held',!on&&poor)})};

  function tick(){if(asleep)return;var d=new Date(),t=(d.getHours()%12||12)+':'+('0'+d.getMinutes()).slice(-2),w=Weather.words();
    [].forEach.call(stage.querySelectorAll('.clock'),function(c){if(c.textContent!==t)c.textContent=t});[].forEach.call(stage.querySelectorAll('.weather'),function(c){if(c.textContent!==w)c.textContent=w})}
  setInterval(tick,5000);Platform.onWeather(function(){tick();if(def&&def.weather)def.weather()});
  /* What is playing: one line in the top row, left of the icons and hung from them, so its length never moves them.
     A song it can name, or nothing at all. A theme that is already showing the same thing large says so with def.playingShown(). */
  var np=null;
  function trackLine(){if(!np)return;var i=np.info,p=Playing.now(),on=!!(p&&p.title)&&Playing.shown()&&!(def.playingShown&&def.playingShown(p)),b=np.el;
    if(!on){if(!i.off){i.off=true;b.style.display='none';if(current===i)H.focus(np.next)}return}
    var what=p.title,who=p.artist,state=[what,who,p.playing,p.canControl].join('|');i.off=!p.canControl;b.style.display='';if(current===i&&i.off)H.focus(np.next);if(state===np.state)return;np.state=state;
    b.setAttribute('aria-label',(p.canControl?(p.playing?'Pause ':'Play '):'Playing ')+what+(who?' by '+who:''));
    b.innerHTML=(p.canControl?'<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="'+(p.playing?'M6.500 5h4v14h-4zM13.500 5h4v14h-4z':'M7.500 4.500v15l12-7.500z')+'"/></svg>':'')+'<b></b><i></i>';b.querySelector('b').textContent=what;b.querySelector('i').textContent=who;i.box=H.box(b)}
  H.playingLine=function(tools,next){var b=document.createElement('button');b.className='np';b.style.display='none';tools.appendChild(b);np={el:b,next:next,state:''};np.info=H.add(b,{grow:1.03,off:true,ok:Playing.toggle})};
  Playing.listen(function(){trackLine();if(def&&def.playing)def.playing()});H.trackLine=trackLine;

  H.time='<span class="clock"></span><span class="weather"></span>';

  H.go=function(name){
    if(!H.directions[name])name=Object.keys(H.directions)[0];
    clearTimeout(calmTimer);if(def){stop();unwatch();if(def.stop)def.stop()}
    opened=null;loads++;if(full){full.onload=full.onerror=null;full=null}
    np=null;def=H.directions[name];H.name=name;
    // Pictures seen in one theme are only gone back to in another that shows them too.
    if(def.picture&&seen.some(function(a){return!Collection.keeps(a)})){var kept=seen[at];seen=seen.filter(Collection.keeps);at=seen.indexOf(kept)}
    items=[];current=null;grid=null;H.resting=false;H.settled=false;mode='';
    // The old theme lets go of everything before the new one asks for anything.
    Motion.release(stage);went=Date.now();stage.className=name;stage.innerHTML='';document.title=def.name;
    menu=H.el('');menu.id='menu';H.el('').id='note';H.el('fill').id='launch';H.el('').id='launch-mark';
    def.start(stage);
    if(H.onchange)H.onchange(name,def);
    clearTimeout(settleTimer);clearTimeout(soonTimer);Motion.flow(false);H.measure();trackLine();if(grid)Motion.still(function(){grid.layout()});tick();H.focus(def.first);H.show();if(def.quiet)Motion.still(function(){H.rest(true)});else H.wake()};
  // Dials can change sizes, so lay out again.
  H.refresh=function(){if(!def)return;if(grid)grid.redraw();if(def.layout)def.layout();H.measure();if(current)Motion.to(current.el,size(current),'gain','scale');if(current&&def.focus)def.focus(current);H.wake()};
})();
