/* Somebody presses anything, in any order, in every theme, while the TV does what TVs do: devices and apps come and go, the screensaver
   is asked for, apps open, fail or come up behind, Home is hidden and shown. After every few steps Home must still be whole.
   usage: node checks/anything.js <built folder> [steps per theme, 400 if left out] [seed] [only this theme]
   A failure says the seed and the last steps, and the same seed does the same again. */
const path=require('path'),fs=require('fs'),{serve,launch,sleep}=require('./chrome'),fake=fs.readFileSync(__dirname+'/fake-tv.js','utf8'),root=path.resolve(process.argv[2]||'tv-next'),STEPS=+process.argv[3]||400,SEED=+process.argv[4]||Date.now()%1e6,ONLY=process.argv[5];
const THEMES=[...fs.readFileSync(root+'/home.js','utf8').matchAll(/H\.directions\.(\w+)\s*=/g)].map(m=>m[1]).filter(t=>!ONLY||t===ONLY),HANDS=+process.env.HANDS||4;
const NAMES=['HBO Max','Netflix','YouTube','Apple TV','Spotify','Disney+','Hulu','Prime Video','Live TV','Peacock','Paramount+','ESPN','Plex','Vimeo','NBA','A New App'],IDS=['com.wbd.stream','netflix','youtube.leanback.v4','com.apple.appletv','spotify-beehive','com.disney.disneyplus-prod','hulu','amazon','com.webos.app.livetv','com.peacocktv.peacockandroid','com.cbs-all-access.webapp.prod','com.espn.score_center','cdp-30','com.vimeo.vimeo','com.nba.gametime','new.app'],APPS=IDS.map((x,i)=>[x,NAMES[i],i%3?'':'#224466']);
function dice(s){let a=s|0;const f=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};f.of=l=>l[Math.floor(f()*l.length)];return f}
const KEYS=[['ArrowUp'],['ArrowDown'],['ArrowLeft'],['ArrowRight'],['ArrowUp'],['ArrowDown'],['ArrowLeft'],['ArrowRight'],['Enter'],['GoBack',461],['x',33],['x',34],['5',53],['ColorF0Red',403],['MediaPlayPause',415],['Unidentified',0]];
const BEFORE="window.fetch=function(){return Promise.reject(Error('offline'))};window.__out=false;Object.defineProperty(document,'hidden',{configurable:true,get:function(){return __out}});window.__show=function(on){__out=!on;document.dispatchEvent(new Event('visibilitychange'))};";
/* What must hold whatever was pressed. Returns what is wrong, in words. */
const WHOLE=`(()=>{var bad=[],t=document.title,c=Home.current(),st=document.getElementById('stage'),W=innerWidth,Q=innerHeight;
  if(document.querySelector('video'))bad.push('a device was opened for a tile');
  if(!/^(up|saver|hidden|opening:[\\w.\\-]+)$/.test(t))bad.push('the title is '+t);
  if(__tv.launches().indexOf('com.local.galleryhome')>=0)bad.push('Home opened itself');
  if(!THEMES.list.some(function(x){return x.id===Home.name}))bad.push('no such theme: '+Home.name);
  if(document.hidden||__tv.closed)return bad;
  if(!st.children.length)bad.push('the stage is empty');
  if(Home.resting||Settings.isOpen()||/^opening/.test(t)||st.classList.contains('asking')||document.getElementById('frame').classList.contains('away'))return bad;
  if(!c)return bad.concat('nothing is chosen');if(!c.el.isConnected)return bad.concat('what is chosen is gone');
  var f=[].filter.call(st.querySelectorAll('.focus'),function(e){return!e.closest('#menu,#settings')}).length;if(f!==1)bad.push(f+' things look chosen');
  var r=c.el.getBoundingClientRect();if(r.width<8||r.height<8)bad.push('what is chosen has no size');else if(r.left<-W*.02||r.top<-Q*.02||r.right>W*1.020||r.bottom>Q*1.020)bad.push('what is chosen ('+(c.el.getAttribute('aria-label')||'?')+') is off the screen: '+[r.left,r.top,r.right,r.bottom].map(Math.round));
  var o=1,e=c.el;while(e&&e!==document.body){o*=+getComputedStyle(e).opacity;if(getComputedStyle(e).visibility==='hidden')o=0;e=e.parentElement}if(o<.25)bad.push('what is chosen cannot be seen ('+o.toFixed(2)+')');
  if(Home.items().filter(function(i){return i.cell}).length<1)bad.push('there are no apps');return bad})()`;
async function live(chrome,url,theme,seed){
  const d=dice(seed),said=[],p=await chrome.page(BEFORE+fake+';try{if(!sessionStorage.getItem("set")){sessionStorage.setItem("set",1);localStorage.clear();localStorage.setItem("theme",'+JSON.stringify(theme)+');sessionStorage.setItem("params",'+JSON.stringify(JSON.stringify({over:false,apps:APPS,recent:[['netflix',Date.now()-6e6],['com.webos.app.hdmi1',Date.now()-9e6]]}))+')}PalmSystem.launchParams=sessionStorage.getItem("params")}catch(e){}');
  const load=async()=>{await p.go(url);for(let i=0;i<80&&!await p.run('!!(window.Home&&Home.name)');i++)await sleep(100);await sleep(700)};await load();
  // Everything that can happen, and how often.
  const press=async(k,n)=>p.run('for(var i=0;i<'+(n||1)+';i++)__tv.key('+JSON.stringify(k[0])+','+(k[1]||0)+')');
  const does=[[40,'key',async()=>{const k=d.of(KEYS);await press(k);return k[0]+(k[1]?' '+k[1]:'')}],[9,'held',async()=>{const k=d.of(KEYS.slice(0,4)),n=4+Math.floor(d()*14);await press(k,n);return k[0]+' x'+n}],
    [4,'long OK',async()=>{await p.run('document.body.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))');await sleep(650);await p.run('document.body.dispatchEvent(new KeyboardEvent("keyup",{key:"Enter",bubbles:true}))');return''}],
    [5,'pointer',async()=>{const x=Math.floor(d()*1200),y=Math.floor(d()*680);await p.run('(()=>{var e=document.elementFromPoint('+x+','+y+')||document.body,o={bubbles:true,cancelable:true,clientX:'+x+',clientY:'+y+',movementX:40,movementY:9,pointerType:"mouse"};e.dispatchEvent(new MouseEvent("mousemove",o));if('+(d()<.5)+'){e.dispatchEvent(new PointerEvent("pointerdown",o));e.dispatchEvent(new PointerEvent("pointerup",o))}})()');return x+','+y}],
    [3,'wheel',async()=>{await p.run('document.body.dispatchEvent(new WheelEvent("wheel",{bubbles:true,cancelable:true,deltaY:'+(d()<.5?-120:120)+'}))');return''}],
    [5,'devices',async()=>{const a=d()<.5,b=d()<.5;await p.run('__tv.push("inputs",__tv.devices('+a+','+b+'))');return a+','+b}],
    [3,'no devices',async()=>{await p.run('__tv.push("inputs",{returnValue:true,devices:[]})');return''}],
    [4,'apps',async()=>{const l=APPS.filter(()=>d()<.8);await p.run('__tv.tell('+JSON.stringify({preload:true,apps:l.length?l:APPS})+')');return l.length+' of '+APPS.length}],
    [5,'screensaver',async()=>{await p.run('__tv.tell({saver:true,over:'+(d()<.5)+',under:"hulu"})');return''}],
    [6,'Home',async()=>{await p.run('__tv.tell({over:'+(d()<.5)+',under:"netflix"})');return''}],
    [4,'picture',async()=>{await p.run('Home.rest('+(d()<.7)+','+(d()<.5)+')');return''}],
    [3,'launch will fail',async()=>{await p.run('__tv.reply={returnValue:false}');return''}],[4,'launch will work',async()=>{await p.run('__tv.reply={returnValue:true}');return''}],
    [4,'app came up',async()=>{await p.run('(()=>{var m=/^opening:(.+)/.exec(document.title);if(m)__tv.tell({opened:m[1]})})()');return''}],[2,'app behind',async()=>{await p.run('__tv.tell({opened:"hulu",other:true})');return''}],
    [3,'hidden and back',async()=>{await p.run('__show(false)');await sleep(120);await p.run('__show(true);__tv.tell({over:false})');return''}],
    [3,'no signal',async()=>{await p.run('__tv.push("media",{returnValue:true,foregroundAppInfo:[{appId:"com.webos.app.hdmi2",type:"photo",playState:"playing"}]})');return''}],
    [2,'theme',async()=>{const t=d.of(THEMES);await p.run('Home.pick('+JSON.stringify(t)+')');return t}]].filter(x=>!(ONLY&&x[1]==='theme')),all=does.reduce((a,x)=>a+x[0],0);
  let wrong=null,n=0,checks=0,back=0;
  for(;n<STEPS&&!wrong;n++){let r=d()*all,w=does.find(x=>(r-=x[0])<0)||does[0];const what=await w[2]();said.push(w[1]+(what?' '+what:''));if(d()<.35)await sleep(d.of([20,60,160,420]));
    if(p.errors.length){wrong='page error: '+p.errors[0];break}
    // Home closed, as it should when an app takes over. The helper loads it again.
    if(await p.run('__tv.closed')){back++;said.push('(loaded again)');await load();continue}
    if(n%7===6){await sleep(1100);if(await p.run('__tv.closed'))continue;checks++;let bad=await p.run(WHOLE);if(bad.length){await sleep(900);bad=await p.run('__tv.closed')?[]:await p.run(WHOLE)}if(bad.length)wrong=bad.join('; ')}}
  // However it ended, a few presses of Back and Home must lead home.
  if(!wrong){await p.run('__tv.reply={returnValue:true};__show(true);__tv.tell({over:false})');for(let i=0;i<4;i++){await press(['GoBack',461]);await sleep(150)}await p.run('__tv.tell({over:false})');await sleep(400);if(await p.run('Home.resting')){await press(['ArrowUp']);await sleep(900)}const bad=await p.run('__tv.closed')?[]:await p.run(WHOLE);if(bad.length)wrong='at the end: '+bad.join('; ')}
  const mem=await p.run('performance.memory?Math.round(performance.memory.usedJSHeapSize/1e6):0'),nodes=await p.run('document.querySelectorAll("*").length');if(!wrong&&nodes>2500)wrong=nodes+' elements are left on the page';
  console.log((wrong?'  FAIL ':'  ok   ')+theme.padEnd(10)+' '+n+' steps, looked at '+checks+' times, loaded again '+back+' times, '+nodes+' elements, '+mem+' MB'+(wrong?'\n         '+wrong+'\n         seed '+seed+', after: '+said.slice(-9).join(' | '):''));await p.close();return!wrong}
(async()=>{const web=await serve(root),jobs=THEMES.map((t,i)=>[t,SEED+i]);let ok=true;console.log('seed '+SEED);
  await Promise.all([...Array(Math.min(HANDS,jobs.length))].map(async()=>{const c=await launch();for(let j;j=jobs.shift();)try{ok=await live(c,web.url,j[0],j[1])&&ok}catch(e){ok=false;console.log('  FAIL '+j[0]+' '+e.message)}c.close()}));web.close();console.log(ok?'whole':'BROKEN');setTimeout(()=>process.exit(ok?0:1),400)})();
