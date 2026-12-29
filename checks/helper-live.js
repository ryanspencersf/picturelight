// The real, whole helper (helper-src/native.js and every module it needs) running against a pretend TV, over time.
//   node checks/helper-live.js [part of a test's name]     LOG=1 prints what the helper wrote down for each failed test
// No clock is waited for: the helper's timers run on a pretend clock, so half an hour of TV takes a second. Nothing here can reach a
// real TV: its bus, remote worker, websocket, page list and network are all stand-ins, and anything else it asks for is refused.
// The parts of the helper that are not in helper-src/ come out of the original package, which is private and so not in git. It is
// looked for beside this copy of the project and in the folders above it, or give it as HELPER_IPK=<file>. HELPER_SRC=<folder> tries another version.
const fs=require('fs'),os=require('os'),path=require('path'),vm=require('vm'),zlib=require('zlib'),EventEmitter=require('events');
const HOME='com.local.galleryhome',LG='com.webos.app.home',HDMI1='com.webos.app.hdmi1',HDMI2='com.webos.app.hdmi2',LOCKED={returnValue:false,errorCode:-102,errorText:'app is locked'};

/* The package, unpacked into a folder that goes away again, with helper-src/ put over it. */
const IPK=(()=>{if(process.env.HELPER_IPK)return process.env.HELPER_IPK;for(let d=path.resolve(__dirname,'..');;d=path.dirname(d)){const f=d+'/home-helper-0.11.22-original.ipk';if(fs.existsSync(f))return f;if(d===path.dirname(d))return null}})();
if(!IPK){console.log('FAILED: home-helper-0.11.22-original.ipk is not here. Give its place as HELPER_IPK=<file>.');process.exit(1)}
const TMP=fs.realpathSync(fs.mkdtempSync(os.tmpdir()+'/helper-live-')),PLACE='/media/developer/apps/usr/palm/applications/com.local.nativehome',IN='/usr/palm/applications/com.local.nativehome/',ROOT=TMP+PLACE,STATE=ROOT+'/state';
process.on('exit',()=>{process.chdir('/');fs.rmSync(TMP,{recursive:true,force:true})});
(()=>{const b=fs.readFileSync(IPK);for(let p=8;p+60<=b.length;){const name=b.toString('latin1',p,p+16),size=+b.toString('latin1',p+48,p+58);if(name.startsWith('data.tar.gz'))untar(zlib.gunzipSync(b.subarray(p+60,p+60+size)));p+=60+size+(size&1)}
  function untar(t){for(let p=0;p+512<=t.length&&t[p];){const field=(a,n)=>t.toString('latin1',p+a,p+a+n).replace(/\0.*$/,''),size=parseInt(field(124,12),8)||0,at='/'+(field(345,155)?field(345,155)+'/':'')+field(0,100).replace(/^\.?\//,''),i=at.indexOf(IN);
    if(i>=0&&t[p+156]===48&&/\.js(on)?$/.test(at)&&!/\.\./.test(at)){const f=ROOT+at.slice(i+IN.length-1);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,t.subarray(p+512,p+512+size))}p+=512+Math.ceil(size/512)*512}}
  const src=path.resolve(process.env.HELPER_SRC||path.join(__dirname,'..','helper-src'));for(const f of fs.readdirSync(src))if(/\.js$/.test(f))fs.copyFileSync(src+'/'+f,ROOT+'/'+f)})();

/* A pretend clock. Whatever is due next runs next, and everything it sets off at once is finished before the clock moves on. */
class Clock{
  constructor(){this.now=0;this.n=0;this.over=false;this.waiting=0;this.list=new Map();this.start=Date.now();this.onError=e=>{throw e}}
  add(f,ms,every,args){const id=++this.n;this.list.set(id,{id,at:this.now+Math.max(1,ms||0),every,f:()=>f(...args||[])});return Object.assign(this.list.get(id),{unref(){return this},ref(){return this}})}
  quit(){for(const t of this.list.values())if(!t.kept)this.list.delete(t.id)}
  drop(t){if(t)this.list.delete(t.id)}
  run(f){try{f()}catch(e){if(e!==GONE)this.onError(e)}}
  // Several things may be waiting at once, a test and the TV it set going, so one loop moves the clock for all of them.
  go(ms){return new Promise(ok=>{this.waiting++;this.add(()=>{this.waiting--;ok()},ms).kept=true;if(!this.going){this.going=true;this.pump()}})}
  async pump(){await quiet();while(this.waiting&&!this.over){let next=null;for(const t of this.list.values())if(!next||t.at<next.at||t.at===next.at&&t.id<next.id)next=t;
    this.now=next.at;if(next.every)next.at+=next.every;else this.list.delete(next.id);this.run(next.f);await quiet()}this.going=false}
}
const quiet=()=>new Promise(ok=>setImmediate(ok)),GONE={gone:'the helper has ended'};

// The tests take turns with the disk more than with the processor, so eight copies of this file share them out.
const SHARE=process.env.SHARE,HANDS=8;let turn=0;
const compiled={};
/* One TV with one helper on it. */
class TV{
  constructor(o){
    // Settings a test may change at any moment.
    Object.assign(this,{front:LG,replyIn:40,refuse:null,socketUp:true,pagesUp:true,pagesIn:15,loads:300,relayDeaf:false,wakesReady:600,popupListed:true,power:{state:'Active'}},o);
    this.clock=new Clock();this.launches=[];this.answers=[];this.crashes=[];this.subs=[];this.sockets=[];this.relay=null;this.relays=0;this.page=null;this.ended=null;this.savers=[];this.closes=0;this.stamp=0;
    this.clock.onError=e=>{this.crashes.push(e);(this.on.uncaughtException||(()=>{throw e}))(e)};this.on={}}
  later(f,ms){return this.clock.add(()=>f(),ms)}
  wait(ms){return this.clock.go(ms)}
  get now(){return this.clock.now}

  /* Home's page, as far as the helper can tell: its title, and what each launch does to it (see enter() in tv-src/tv-shell.js). */
  get up(){return!!this.page&&/^(up|saver|opening:.*)$/.test(this.page.title)}
  enter(p){
    if(!this.page){const page=this.page={title:'Home',shown:false,rested:0,upAt:-1e9};this.later(()=>{if(this.page!==page)return;page.loaded=true;page.title='hidden';page.shown=false;(page.queue||[]).forEach(q=>this.enter(q))},this.loads)}
    const h=this.page;if(!h.loaded){(h.queue=h.queue||[]).push(p);return}
    if(p.opened){if(p.other?h.shown:/^opening:/.test(h.title)||!h.shown)this.leave();return}
    if(p.preload)return;
    if(p.saver===true){h.title='saver';h.shown=true;return}
    // Home pressed again while its apps are up puts them away, though not in the first second.
    if(h.shown&&h.title==='up'&&!h.resting&&this.now-h.upAt>1000){h.resting=true;h.rested++;return}
    if(!h.shown||h.resting)h.upAt=this.now;h.shown=true;h.resting=false;h.title='up';h.under=p.under}
  leave(){const h=this.page;if(h){h.shown=false;h.title='hidden'}}
  // Someone picks a tile in Home: Home holds its colour until the helper says the app is there.
  pick(id,ms){this.page.title='opening:'+id;this.later(()=>this.show(id),ms||900)}

  /* What is in front, the power status, and the remote. */
  windows(){const w=[{appId:this.front,windowType:'_WEBOS_WINDOW_TYPE_CARD',displayId:0}];if(this.up&&this.popupListed)w.push({appId:HOME,windowType:'_WEBOS_WINDOW_TYPE_POPUP',displayId:0});return w}
  show(id){this.front=id;this.push(/getForegroundAppInfo/)}
  is(state,processing,onOff){this.power={state};if(processing)this.power.processing=processing;if(onOff)this.power.onOff=onOff;this.push(/getPowerState/)}
  push(which){for(const s of this.sockets)for(const id in s.subs)if(which.test(s.subs[id].uri))s.tell(id,this.read(s.subs[id]))}
  read(m){return/getPowerState/.test(m.uri)?Object.assign({returnValue:true},this.power):/getForegroundAppInfo/.test(m.uri)?Object.assign({returnValue:true,appId:this.front},m.payload&&m.payload.extraInfo?{foregroundAppInfo:this.windows()}:{}):
    /listLaunchPoints|listApps/.test(m.uri)?{returnValue:true,launchPoints:APPS,apps:APPS}:/media.controls/.test(m.uri)?{returnValue:true}:null}
  say(line){if(this.relay)this.relay.stdout.emit('data',line+'\n')}
  press(){this.say('HOME')}
  // Three quick presses, as the program that reads the remote takes them: it marks the helper as stopped, says so and ends.
  tripleHome(){for(let i=0;i<3;i++)this.press();fs.writeFileSync(STATE+'/stop-generation','S'+require('crypto').randomBytes(16).toString('hex'));fs.writeFileSync(STATE+'/blocked','stopped',{mode:0o664});this.say('EXIT 27 triple-home');this.relay.die(27,null)}
  // Off and on, briefly or for long enough that the TV sleeps for real.
  async offAndOn(kind,o){this.is('Active','Request Power Off');await this.wait(200);this.is('Active Standby');await this.wait(o&&o.brief?1500:60000);if(kind==='Suspend'){this.is('Suspend');this.socketUp=false;this.dropSockets();await this.wait(3000);this.socketUp=true}this.is(kind,'Prepare Power On','on');await this.wait(1000);this.show(LG);await this.wait(2500);this.is('Active');await this.wait(15000)}
  dropSockets(){for(const s of this.sockets.slice())s.terminate()}
  async sleep(kind,o){o=o||{};this.is('Active','Request Power Off');await this.wait(150);this.is('Active','Request Active Standby');await this.wait(150);this.is('Active','Prepare Active Standby','off');this.say('INPUT_WAIT');await this.wait(400);
    if(!o.staysUp)this.leave();this.is('Active Standby');await this.wait(60000);if(kind==='Suspend'){this.is('Suspend');if(o.dropped){this.socketUp=false;this.dropSockets()}await this.wait(3000)}}
  // Waking: LG's home shows first, and the remote can be read again a little after the TV has settled.
  async wake(kind,to,o){o=o||{};this.later(()=>this.say('READY'),2900+this.wakesReady);this.is(kind,'Prepare Power On','on');await this.wait(300);this.is(kind,'LastInput Ready','on');this.wokeAt=this.now;await this.wait(700);this.is(kind,'Screen On','on');await this.wait(500);if(to!==this.front)this.show(to||LG);await this.wait(o.settles===undefined?1400:o.settles);this.is('Active')}
  // The TV's own request to cover an idle screen. Its status message can come first, last or not at all.
  async askSaver(status){const stamp='t'+ ++this.stamp,from=this.now,s=()=>this.is('Active','Request Screen Saver');if(status==='before'){s();await this.wait(4)}
    this.savers.forEach(e=>this.clock.run(()=>e.emit('response',{payload:{returnValue:true,state:'Active',timestamp:stamp}})));if(status==='after'){await this.wait(4);s()}
    await this.wait(4000);const a=this.answers.filter(a=>a.timestamp===stamp);if(status!=='never'){this.is('Active','Screen On');this.is('Active')}return a.length===1?{lg:a[0].ack,in:a[0].at-from}:a.length}

  /* The bus. */
  call(uri,p,f){const reply=x=>this.later(()=>f&&f({payload:x}),this.replyIn);
    if(/applicationManager\/launch$/.test(uri)){if(p.id==='com.local.nativehome'){this.again=(this.again||0)+1;reply({returnValue:true});this.clock.add(()=>{if(this.ended===null)return this.crashes.push(Error('two helpers at once'));this.helper(p.params,true).catch(e=>{if(e!==GONE)this.crashes.push(e)})},600).kept=true;return}const l={at:this.now,id:p.id,params:p.params||{},preload:p.preload},no=this.refuse&&this.refuse(l);l.ok=!no;this.launches.push(l);
      this.later(()=>{if(!no){if(p.id===HOME)this.enter(l.params);else{this.leave();this.show(p.id)}}if(f)f({payload:no||{returnValue:true}})},this.replyIn);return}
    // This TV refuses the helper's own name the right to close an app; its public tool may.
    if(/closeByAppId$/.test(uri))return reply({returnValue:false,errorCode:-1,errorText:'not permitted'});
    if(/responseScreenSaverRequest$/.test(uri)){this.answers.push(Object.assign({at:this.now},p));return reply({returnValue:true})}
    if(/nativehome\.service\/disable$/.test(uri))this.startsItself=false;
    if(/nativehome\.service\/status$/.test(uri))return reply({returnValue:true,state:{enabled:true,schema:3,intervalSeconds:30}});
    reply({returnValue:/nativehome\.service|activitymanager/.test(uri)})}
  subscribe(uri){const e=new EventEmitter();e.cancel=()=>{this.savers=this.savers.filter(x=>x!==e)};if(/registerScreenSaverRequest$/.test(uri)){this.savers.push(e);this.later(()=>e.emit('response',{payload:{returnValue:true,subscribed:true}}),20)}return e}
  tool(args,f){const uri=args[2],p=JSON.parse(args[3]);this.later(()=>{if(/closeByAppId$/.test(uri)){this.closes++;if(p.id===HOME)this.page=null;f(null,'{"returnValue":true}')}else if(/dev\/running$/.test(uri))f(null,JSON.stringify({returnValue:true,running:this.page?[{id:HOME}]:[]}));else f(Error('unknown'),'')},60)}

  /* The program that reads the remote. It answers every P, and ends on Q or when it is let go. */
  spawn(file,args){const c=new EventEmitter(),tv=this;let over=false;c.stdout=new EventEmitter();c.stderr=new EventEmitter();c.pid=1000+ ++this.relays;
    const end=(code,signal)=>{if(over)return;over=true;tv.later(()=>{if(tv.relay===c)tv.relay=null;c.emit('exit',code,signal);c.emit('close',code,signal)},30)};c.kill=s=>end(null,s);c.die=end;
    c.stdin={on(){},write(x){if(over)return;if(x==='P'&&!tv.relayDeaf)tv.later(()=>{if(!over)c.stdout.emit('data','P\n')},2);if(x==='Q')this.end()},end(){if(!over)tv.later(()=>{c.stdout.emit('data','EXIT 24\n');end(24,null)},800)}};
    if(!/\/relay$/.test(file))throw Error('unknown program '+file);
    if(args[0]==='cleanup')this.later(()=>end(0,null),200);else{this.relay=c;this.relayArgs=args;this.later(()=>{if(!over)c.stdout.emit('data','DEVICE /dev/input/event1 LGE RCU\nREADY\n')},700)}return c}

  /* The websocket on port 3001, and the list of pages on 9998. */
  socket(){const tv=this;return class extends EventEmitter{
    constructor(url){super();if(!/^wss:\/\/127\.0\.0\.1:3001$/.test(url))throw Error('not this TV: '+url);this.subs={};tv.later(()=>{if(this.done)return;if(!tv.socketUp){this.emit('error',Object.assign(Error('refused'),{code:'ECONNREFUSED'}));return this.terminate()}this.open=true;tv.sockets.push(this);this.emit('open')},15)}
    tell(id,payload){tv.later(()=>{if(!this.done)this.emit('message',JSON.stringify({type:'response',id,payload}))},3)}
    send(raw){if(!this.open||this.done)throw Error('closed');const m=JSON.parse(raw);if(tv.socketDeaf)return;if(m.type==='register')return void tv.later(()=>{if(!this.done)this.emit('message','{"type":"registered","id":"register","payload":{}}')},8);if(m.type==='unsubscribe')return void delete this.subs[m.id];if(m.type==='subscribe')this.subs[m.id]=m;const r=tv.read(m);this.tell(m.id,r||{returnValue:false})}
    ping(f){if(f)f();if(!tv.socketDeaf)tv.later(()=>{if(!this.done)this.emit('pong')},2)}
    terminate(){if(this.done)return;this.done=true;this.open=false;tv.sockets=tv.sockets.filter(s=>s!==this);tv.later(()=>this.emit('close',1006),1)}}}
  get http(){const tv=this;return{get(o,f){const r=new EventEmitter();let gone=false;r.setTimeout=(ms,g)=>tv.later(()=>{if(!gone)g()},ms);r.abort=()=>{if(!gone){gone=true;r.emit('error',Error('aborted'))}};if(o.host!=='127.0.0.1'||o.port!==9998)throw Error('not this TV: '+JSON.stringify(o));
    if(tv.pagesUp!=='silent')tv.later(()=>{if(gone)return;gone=true;if(!tv.pagesUp)return r.emit('error',Error('refused'));const a=new EventEmitter();a.setEncoding=()=>{};f(a);a.emit('data',JSON.stringify(tv.page?[{title:tv.page.title,url:'file:///media/developer/apps/usr/palm/applications/'+HOME+'/index.html'}]:[]));a.emit('end')},tv.pagesIn);return r}}}

  /* The helper's own settings, asked for the way its panel does. */
  async setting(method,enabled){fs.writeFileSync(STATE+'/home-request.json',JSON.stringify({id:require('crypto').randomBytes(16).toString('hex'),method,enabled,expires:this.clock.start+this.now+5000}));await this.wait(1000);const r=JSON.parse(fs.readFileSync(STATE+'/home-response.json'));if(r.returnValue!==true)throw Error('the setting was refused: '+JSON.stringify(r))}

  /* Starts native.js. Everything outside itself that it asks for is given here, and nothing else is. */
  async helper(params,again){if(!again)this.fresh();this.ended=null;return this.begin(params)}
  fresh(){fs.rmSync(STATE,{recursive:true,force:true});fs.mkdirSync(STATE);fs.writeFileSync(STATE+'/ssap-key.json','{"key":"pretend"}');fs.writeFileSync(STATE+'/apps.json',JSON.stringify(APPS.map(a=>a.id).filter(i=>i!=='new.app')));
    [['',0o770],['/ssap-key.json',0o640],['/apps.json',0o644]].forEach(([f,mode])=>{fs.chownSync(STATE+f,process.getuid(),process.getgid());fs.chmodSync(STATE+f,mode)})}
  async begin(params){
    const tv=this,c=this.clock,made={},T0=c.start,Now=class extends Date{constructor(...a){a.length?super(...a):super(T0+c.now)}static now(){return Math.floor(T0+c.now)}};
    const own={argv:['node','native.js',JSON.stringify(params)],pid:4242,versions:Object.assign({},process.versions,{node:'8.12.0'}),
      hrtime:()=>[Math.floor(c.now/1000),Math.round(c.now%1000*1e6)],on(n,f){tv.on[n]=f},kill(){throw Error('nothing here may be killed')},exit(code){tv.ended=code||0;c.quit();tv.sockets=[];tv.savers=[];tv.relay=null;if(tv.on.exit)tv.on.exit(code);throw GONE}},proc=Object.create(process,Object.keys(own).reduce((a,k)=>(a[k]={value:own[k],writable:true},a),{}));
    const outside={fs:Object.assign({},fs,{fsyncSync(){}}),os:Object.assign({},os,{networkInterfaces:()=>({lo:[{family:'IPv4',address:'127.0.0.1',internal:false}]})}),http:this.http,child_process:{spawn:(f,a)=>this.spawn(f,a),execFile:(f,a,o,g)=>{if(f!=='/usr/bin/luna-send-pub')throw Error('unknown program '+f);this.tool(a,g)}},
      '/usr/lib/node_modules/webos-service':function(){this.activityManager={create(){}};this.call=(u,p,f)=>tv.call(u,p,f);this.subscribe=u=>tv.subscribe(u)}};
    const load=(name,from)=>{if(outside[name])return outside[name];if(/^(crypto|path|events|buffer|constants|url|util)$/.test(name))return require(name);if(!/^[./]/.test(name))throw Error('the helper asked for '+name);
      const f=path.resolve(from,name).replace(/(\.js)?$/,'.js');if(f===ROOT+'/websocket.js')return this.socket();if(/compat-runtime\.js$/.test(f))return require(f);if(made[f])return made[f].exports;const m=made[f]={exports:{}};
      compiled[f]=compiled[f]||vm.compileFunction(fs.readFileSync(f,'utf8').split('/media/developer/').join(TMP+'/media/developer/'),['exports','require','module','process','setTimeout','clearTimeout','setInterval','clearInterval','setImmediate','Date'],{filename:f});
      compiled[f].call(m.exports,m.exports,n=>load(n,path.dirname(f)),m,proc,(g,ms,...a)=>c.add(g,ms,0,a),t=>c.drop(t),(g,ms,...a)=>c.add(g,ms,ms,a),t=>c.drop(t),g=>c.add(g,0),Now);return m.exports};
    c.run(()=>load(ROOT+'/native.js','/'));await quiet()}
  log(){try{return['controller.log.previous','controller.log'].map(f=>{try{return fs.readFileSync(STATE+'/'+f,'utf8')}catch(e){return''}}).join('').split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(x=>x.event!=='contract-snapshot')}catch(e){return[]}}

  /* What the helper asked the TV to open since the mark, in words. Loading Home out of sight is left out unless asked for. */
  mark(){this.from=this.launches.length;this.markAt=this.now;if(this.page)this.page.rested=0}
  since(warm){return this.launches.slice(this.from||0).filter(l=>warm||!l.preload)}
  did(warm){return this.since(warm).map(l=>word(l)+(l.ok?'':' refused'))}
}
const word=l=>l.id===HOME?l.preload?'load':l.params.saver?'saver':l.params.opened?(l.params.other?'make way for ':'arrived ')+l.params.opened:l.params.reason||'head start':'open '+l.id;
const APPS=[['netflix','Netflix'],['hulu','Hulu'],['com.wbd.stream','HBO Max'],['youtube.leanback.v4','YouTube'],[HDMI1,'HDMI 1'],[HDMI2,'HDMI 2'],['com.webos.app.livetv','Live TV'],['new.app','New']].map(([id,title])=>({id,title,iconColor:'#000000'}));

let failed=0,passed=0;const only=process.argv[2],same=(a,b,why)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw Error((why?why+': ':'')+x+' instead of '+y)},yes=(x,why)=>{if(!x)throw Error(why)};
// Each test starts with a helper that has settled, over the app named, with Home loaded out of sight.
async function test(name,o,f){if(only?!name.includes(only):turn++%HANDS!==+SHARE)return;const tv=new TV(o);
  try{await tv.helper(o.start||{nativeHomeStart:true,nativeHomePanel:true});if(!o.start){await tv.wait(5000);yes(tv.relay,'the helper did not start');tv.mark()}await f(tv);if(tv.crashes.length)throw tv.crashes[0];if(!o.ends&&tv.ended!==null)throw Error('the helper ended, with '+tv.ended);passed++;console.log('  ok '+name);if(process.env.LOG==='all')throw Error('(shown because LOG=all)')}
  catch(e){failed++;console.log('FAILED '+name+'\n       '+(e&&e.message||e));if(process.env.LOG)console.log((e&&e.stack||'')+'\n'+tv.log().map(x=>{const t=x.time-tv.clock.start;delete x.time;return'       '+t+' '+JSON.stringify(x).slice(0,220)}).join('\n')+'\n'+tv.launches.map(l=>'       '+l.at+' '+word(l)+' '+l.ok).join('\n'))}
  tv.clock.over=true}

(async()=>{
if(!SHARE&&!only){const cp=require('child_process');let left=HANDS,ok=0,all=0,bad=0;for(let i=0;i<HANDS;i++){let o='';const c=cp.spawn(process.execPath,[__filename],{env:Object.assign({},process.env,{SHARE:String(i)})});c.stdout.on('data',d=>o+=d);c.stderr.on('data',d=>o+=d);
  c.on('close',code=>{const m=/^(?:passed|FAILED) (\d+) of (\d+)$/m.exec(o);if(m){ok+=+m[1];all+=+m[2]}else bad++;process.stdout.write(o.replace(/^(passed|FAILED) \d+ of \d+\n/m,''));if(--left===0){console.log((bad||ok<all?'FAILED ':'passed ')+ok+' of '+all);process.exit(bad||ok<all?1:0)}})}return}
/* 1. Home, pressed. */
await test('Home pressed over an app opens Home at once, and says what it is over',{front:'netflix'},async tv=>{tv.press();await tv.wait(3000);same(tv.did(),['home']);const l=tv.since()[0];same(l.at,tv.markAt);same([l.params.over,l.params.under],[true,'netflix']);yes(l.params.apps.length>5,'no app names');yes(l.params.recent.some(r=>r[0]==='netflix'),'the app is not among the recent ones');same(tv.page.title,'up')});
await test('Home pressed over an input opens Home, and it stays',{front:HDMI2},async tv=>{tv.press();await tv.wait(20000);same(tv.did(true),['home']);same(tv.since()[0].params.under,HDMI2);yes(tv.up,'Home is not up')});
await test('Home pressed twice quickly leaves the apps up; twice slowly puts them away',{front:'netflix'},async tv=>{for(const [gap,launches,rested] of [[15,1,0],[250,2,0],[2500,2,1]]){tv.leave();await tv.wait(3000);tv.mark();tv.press();await tv.wait(gap);tv.press();await tv.wait(3000);same([gap,tv.did().length,tv.page.rested,tv.up],[gap,launches,rested,true])}});
await test('an app picked in Home gets the screen as soon as it is there',{},async tv=>{tv.press();await tv.wait(3000);for(const id of ['netflix',HDMI1]){tv.mark();tv.pick(id,900);await tv.wait(3000);same(tv.did(),['arrived '+id]);yes(tv.since()[0].at-tv.markAt<1400,'too slow');same(tv.up,false);tv.press();await tv.wait(3000)}});
await test('Home pressed while an app is opening wins, at whatever moment',{},async tv=>{for(let d=0;d<=1300;d+=50){tv.leave();tv.show(LG);await tv.wait(3000);tv.press();await tv.wait(3000);tv.pick('netflix',600);await tv.wait(d);tv.press();await tv.wait(4000);same([d,tv.up,tv.front],[d,true,'netflix'])}});
await test('Home is loaded again out of sight after an app has closed it, and a press then only shows it',{front:'netflix'},async tv=>{tv.show('hulu');tv.page=null;tv.mark();await tv.wait(3000);same(tv.did(true),['load']);same(tv.page.title,'hidden');tv.press();await tv.wait(100);yes(tv.up,'Home is not up')});

/* 2. The screensaver. */
await test('the screensaver is ours, whenever the status message comes',{front:'netflix'},async tv=>{for(const status of ['before','after','never']){tv.mark();const a=await tv.askSaver(status);same([status,a.lg,tv.did(),tv.page.title],[status,false,['saver'],'saver']);yes(a.in<500,'answered after '+a.in);tv.leave();await tv.wait(125000)}});
await test('the screensaver is ours over an input, over LG\'s home and over Home',{},async tv=>{for(const id of [HDMI1,LG]){tv.show(id);await tv.wait(3000);same((await tv.askSaver('before')).lg,false);same(tv.page.title,'saver');tv.press();await tv.wait(3000);same(tv.page.title,'up');same((await tv.askSaver('before')).lg,false);same(tv.page.title,'saver');tv.leave()}});
await test('Home refusing the screensaver once is closed and opened again, in time',{front:'netflix'},async tv=>{let n=0;tv.refuse=()=>n++?null:LOCKED;const a=await tv.askSaver('before');same([a.lg,tv.did(),tv.closes,tv.page.title],[false,['saver refused','saver'],1,'saver']);yes(a.in<1500,'answered after '+a.in)});
await test('Home refusing for good keeps LG\'s clock out nine times; the tenth time it has a turn, and only then',{front:'netflix'},async tv=>{tv.refuse=()=>LOCKED;const all=[];for(let i=0;i<12;i++){all.push((await tv.askSaver(['before','after','never'][i%3])).lg);await tv.wait(126000)}same(all,all.map((_,i)=>i===9))});
await test('one good screensaver, and the misses before it are forgotten',{front:'netflix'},async tv=>{for(let r=0;r<2;r++){tv.refuse=()=>LOCKED;for(let i=0;i<8;i++){same((await tv.askSaver('before')).lg,false);await tv.wait(126000)}tv.refuse=null;same((await tv.askSaver('before')).lg,false);await tv.wait(3000);tv.leave();await tv.wait(120000)}});
await test('a TV slow to open Home is answered in time all the same, and once',{front:'netflix'},async tv=>{tv.replyIn=2600;const a=await tv.askSaver('before');same(a.lg,false);yes(a.in<=1600,'answered after '+a.in)});
await test('a page that never shows its picture is closed, so nothing still stays on the panel',{front:'netflix'},async tv=>{tv.page=null;tv.loads=1e9;same((await tv.askSaver('before')).lg,false);await tv.wait(2500);same([tv.closes,tv.log().filter(x=>x.event==='gallery-saver-unseen').length],[1,1])});
await test('a screensaver someone ends at once has still been seen, and Home stays loaded',{front:HDMI2},async tv=>{const page=tv.page;tv.later(()=>tv.leave(),2500);await tv.askSaver('before');await tv.wait(3000);same([tv.closes,tv.page===page],[0,true])});
await test('while the TV goes to sleep, and while Home is off, LG decides',{front:'netflix'},async tv=>{const s=tv.sleep('Active Standby');await tv.wait(450);same((await tv.askSaver('never')).lg,true);await s;await tv.wake('Active Standby');await tv.wait(3000);same((await tv.askSaver('before')).lg,false);await tv.setting('setHomeControl',false);tv.mark();same((await tv.askSaver('before')).lg,true);same(tv.did(true),[])});

/* 3. Asleep, and awake again. */
for(const kind of ['Active Standby','Suspend']){
await test(kind+': Home opens at the first sign of waking, once',{front:'netflix'},async tv=>{for(let i=0;i<3;i++){await tv.sleep(kind);tv.mark();await tv.wake(kind);await tv.wait(60000);same(tv.did(),['head start']);yes(tv.since()[0].at-tv.wokeAt<50,'late');same([tv.up,tv.page.rested],[true,0])}});
await test(kind+': refused, Home is asked for again until it opens, and then no more',{front:'netflix'},async tv=>{for(const ms of [500,2500,6000,12000]){await tv.sleep(kind);tv.mark();let from=null;tv.refuse=()=>{if(from===null)from=tv.now;return tv.now-from<ms?LOCKED:null};await tv.wake(kind);await tv.wait(25000);same([ms,tv.did().filter(x=>!/refused/.test(x)).length,tv.up,tv.page.rested],[ms,1,true,0]);tv.leave()}});
await test(kind+': an input that comes forward after LG\'s home is not left behind Home, whenever it comes',{},async tv=>{for(let d=0;d<=6000;d+=170){tv.show('netflix');await tv.sleep(kind);const w=tv.wake(kind);tv.later(()=>tv.show(HDMI2),1600+d);await w;await tv.wait(25000);same([d,tv.front,tv.up],[d,HDMI2,false])}});
await test(kind+': nor is one that comes after a moment with nothing in front',{},async tv=>{for(const gap of ['','com.webos.app.cpcover']){tv.show('netflix');await tv.sleep(kind);await tv.wake(kind);tv.show(gap);await tv.wait(300);tv.show(HDMI1);await tv.wait(25000);same([gap,tv.front,tv.up],[gap,HDMI1,false])}});
await test(kind+': nor is one that comes while Home is still loading',{loads:4000},async tv=>{for(const d of [0,1000,2500]){tv.show('netflix');await tv.sleep(kind);tv.page=null;await tv.wake(kind);tv.later(()=>tv.show(HDMI2),d);await tv.wait(25000);same([d,tv.front,tv.up],[d,HDMI2,false])}});
await test(kind+': what was on last, put back by the TV itself, stays under Home',{},async tv=>{for(const id of ['netflix',HDMI2]){tv.show(id);await tv.sleep(kind);tv.mark();await tv.wake(kind,id);await tv.wait(30000);same([id,tv.did(),tv.up,tv.page.rested],[id,['head start'],true,0])}});
await test(kind+': an app the TV puts back after LG\'s home stays under Home too',{},async tv=>{for(let d=0;d<=4000;d+=500){tv.show('netflix');await tv.sleep(kind);tv.mark();const w=tv.wake(kind);tv.later(()=>tv.show('netflix'),1600+d);await w;await tv.wait(20000);same([d,tv.up,tv.did()],[d,true,['head start']])}});
await test(kind+': a TV that slept with Home up wakes with its apps still there',{front:'netflix'},async tv=>{tv.press();await tv.wait(5000);await tv.sleep(kind,{staysUp:true});tv.mark();await tv.wake(kind);await tv.wait(20000);same([tv.up,tv.page.rested],[true,0])});
await test(kind+': an input picked in Home right after waking keeps the screen',{},async tv=>{for(let d=0;d<=5000;d+=250){tv.show('netflix');await tv.sleep(kind);const w=tv.wake(kind);tv.later(()=>tv.pick(HDMI1,500),2000+d);await w;await tv.wait(20000);same([d,tv.front,tv.up],[d,HDMI1,false])}});
}
await test('the websocket lost in the sleep: Home still opens, once, when it is back',{front:'netflix'},async tv=>{await tv.sleep('Suspend',{dropped:true});tv.mark();await tv.wake('Suspend');tv.socketUp=true;await tv.wait(40000);same([tv.did().length,tv.up,tv.page.rested],[1,true,0])});
await test('the websocket lost while waking does not open Home twice',{front:'netflix'},async tv=>{for(let d=100;d<=6000;d+=300){await tv.sleep('Suspend');tv.mark();const w=tv.wake('Suspend');tv.later(()=>tv.dropSockets(),d);await w;await tv.wait(40000);same([d,tv.up,tv.page.rested],[d,true,0])}});
await test('Home pressed while the TV wakes is not followed by another opening',{front:'netflix'},async tv=>{for(let d=3000;d<=6000;d+=100){await tv.sleep('Active Standby');const w=tv.wake('Active Standby');tv.later(()=>{tv.leave();tv.say('READY');tv.mark();tv.press()},d);await w;await tv.wait(20000);same([d,tv.did(),tv.page.rested],[d,['home'],0])}});
for(const loads of [6000,9000,14000])await test('waking a slow TV, with Home '+loads/1000+' s in loading: it is opened once, and its apps stay up',{front:LG,loads:300,popupListed:false},async tv=>{await tv.wait(3000);await tv.sleep('Suspend');tv.page=null;tv.loads=loads;tv.mark();await tv.wake('Suspend');await tv.wait(30000);same([tv.did(),tv.up,tv.page.rested],[['head start'],true,0])});
await test('waking with a slow list of pages: Home pressed or switched off meanwhile is not followed by another opening',{front:'netflix',popupListed:false},async tv=>{for(let d=4000;d<=6000;d+=200)for(const what of ['press','off']){tv.pagesIn=15;await tv.setting('setHomeControl',true);await tv.sleep('Active Standby');const w=tv.wake('Active Standby');tv.pagesIn=900;tv.later(()=>{tv.leave();tv.mark();if(what==='press')tv.press();else tv.setting('setHomeControl',false)},d);await w;await tv.wait(20000);const n=tv.did().length;yes(what==='press'?n===1&&!tv.page.rested:n===0||tv.since()[0].at-tv.markAt<450,what+' at '+d+': '+tv.did())}});
await test('without the list of pages, or on a TV that does not name Home among its windows, waking still opens Home once',{front:'netflix'},async tv=>{for(const set of [{pagesUp:false},{pagesUp:'silent'},{pagesUp:true,popupListed:false}]){Object.assign(tv,set);await tv.sleep('Suspend');tv.mark();await tv.wake('Suspend');await tv.wait(60000);same([set,tv.did(),tv.up],[set,['head start'],true]);yes(tv.since()[0].at-tv.wokeAt<=350,'late')}});
await test('LG\'s home closing Home just after waking is answered by opening it again',{front:'netflix'},async tv=>{await tv.sleep('Suspend');await tv.wake('Suspend');await tv.wait(3000);tv.mark();tv.page=null;tv.show(LG);await tv.wait(20000);same([tv.did(),tv.up],[['return'],true])});
// Everything at odd times. The same odd times on every run, unless SEED says otherwise.
for(let part=0;part<4;part++)await test('waking with everything at odd times, part '+(part+1),{},async tv=>{let seed=(+process.env.SEED||2)*1000+part;const any=(a,b)=>{seed=(seed*1103515245+12345)%2147483648;return Math.floor(a+(b-a)*seed/2147483648)},one=l=>l[any(0,l.length)];
  for(let i=0;i<25;i++){const c={kind:one(['Suspend','Active Standby']),was:one(['netflix',HDMI2,LG]),input:one([0,1,1]),gap:one([null,'','com.webos.app.cpcover']),at:any(1550,9000),loads:any(200,5000),loaded:one([0,1]),replyIn:any(10,900),pagesIn:any(5,250),ready:any(0,5000),settles:any(200,4000)};
    Object.assign(tv,{replyIn:40,pagesIn:15,loads:300});tv.show(c.was);await tv.wait(3000);await tv.sleep(c.kind);if(!c.loaded)tv.page=null;Object.assign(tv,{replyIn:c.replyIn,pagesIn:c.pagesIn,loads:c.loads,wakesReady:c.ready});tv.mark();const w=tv.wake(c.kind,LG,{settles:c.settles});
    if(c.input){if(c.gap!==null)tv.later(()=>tv.show(c.gap),c.at-40);tv.later(()=>tv.show(HDMI2),c.at)}await w;await tv.wait(45000);same([tv.front,tv.up,tv.up&&tv.page.rested],c.input?[HDMI2,false,false]:[LG,true,0],JSON.stringify(c)+' '+tv.did());tv.leave()}});
await test('nothing is opened while the TV goes to sleep, or sleeps',{front:'netflix'},async tv=>{tv.mark();const s=tv.sleep('Active Standby');await tv.wait(500);tv.show(LG);await s;await tv.wait(600000);same(tv.did(true),[])});
await test('a TV told to stay on its input at power-on does',{front:HDMI1},async tv=>{await tv.setting('setKeepSource',true);await tv.sleep('Active Standby');tv.mark();await tv.wake('Active Standby',HDMI1);await tv.wait(30000);same([tv.did(),tv.up],[[],false])});
for(const d of [0,400,1200,3000,6000])await test('started with the TV, '+d+' ms before it has woken: Home opens once',{start:{nativeHomeAuto:true,nativeHomeBoot:true},power:{state:'Active Standby',processing:'Prepare Power On',onOff:'on'}},async tv=>{tv.mark();tv.later(()=>tv.is('Active Standby','LastInput Ready','on'),d);tv.later(()=>tv.is('Active Standby','Screen On','on'),d+500);tv.later(()=>tv.is('Active'),d+1500);await tv.wait(40000);same([tv.did().length,tv.up,tv.page.rested],[1,true,0],tv.did().join())});

/* 4. An app or an input with a button of its own. */
await test('an app or input brought up by its own button while Home is up gets the screen',{front:'hulu'},async tv=>{await tv.wait(20000);for(const [id,over] of [['netflix','hulu'],[HDMI2,'netflix'],['new.app',LG],[HDMI1,HDMI2]]){tv.show(over);await tv.wait(2000);tv.press();await tv.wait(5000);tv.mark();tv.show(id);await tv.wait(3000);same(tv.did(),['make way for '+id]);yes(tv.since()[0].at-tv.markAt<500,'late');same(tv.up,false)}});
await test('the same after a moment with nothing in front, and when the screensaver is on',{front:'hulu'},async tv=>{await tv.wait(20000);tv.press();await tv.wait(5000);tv.show('');await tv.wait(400);tv.show('netflix');await tv.wait(3000);same(tv.up,false);await tv.askSaver('before');same(tv.page.title,'saver');tv.show(HDMI1);await tv.wait(3000);same(tv.up,false)});
await test('Home stays over the app it was opened over, and over one already on its way when Home was pressed',{front:'hulu'},async tv=>{await tv.wait(20000);tv.press();await tv.wait(3000);tv.show('');await tv.wait(200);tv.show('hulu');await tv.wait(3000);same(tv.up,true);tv.leave();tv.show(LG);await tv.wait(3000);tv.press();await tv.wait(500);tv.show('netflix');await tv.wait(3000);same(tv.up,true)});

/* 5. Home being updated. */
await test('Home pressed during an update opens as soon as the update is done',{front:'netflix'},async tv=>{const until=tv.now+20000;tv.refuse=()=>tv.now<until?LOCKED:null;tv.press();await tv.wait(30000);const good=tv.since().filter(l=>l.ok);same([good.length,tv.up,tv.page.rested],[1,true,0]);yes(good[0].at-until<=2100,'late by '+(good[0].at-until));yes(tv.did().length<=12,'asked too often: '+tv.did().length)});
await test('Home pressed again and again during an update does not end the helper',{front:'netflix'},async tv=>{const until=tv.now+20000;tv.refuse=()=>tv.now<until?LOCKED:null;for(let i=0;i<40;i++){tv.press();await tv.wait(500)}await tv.wait(5000);same([tv.ended,tv.relays,tv.up],[null,1,true]);tv.leave();await tv.wait(3000);tv.press();await tv.wait(1000);yes(tv.up,'the next press did nothing')});
await test('a Home that never opens hands the button back to LG in the end',{front:'netflix'},async tv=>{tv.refuse=l=>l.id===HOME?LOCKED:null;tv.press();await tv.wait(30000);same(!!tv.relay,true);await tv.wait(30000);yes(!tv.relay,'the helper is still holding the button')});

await test('Home pressed three times quickly gives the button to LG until the TV is next turned on, however long it was off',{front:'netflix'},async tv=>{for(const [kind,o] of [['Active Standby',{brief:true}],['Active Standby'],['Suspend']]){tv.mark();tv.tripleHome();await tv.wait(600000);same([kind,tv.front,!!tv.relay,tv.again||0],[kind,LG,false,0]);await tv.offAndOn(kind,o);same([kind,tv.ended,!!tv.relay,tv.again],[kind,null,true,1]);tv.again=0;tv.leave();tv.show('netflix');await tv.wait(3000);tv.mark();tv.press();await tv.wait(3000);same([kind,tv.did(),tv.up],[kind,['home'],true])}});
await test('a Home that would not open is tried again when the TV is next turned on',{front:'netflix'},async tv=>{tv.refuse=l=>l.id===HOME?LOCKED:null;tv.press();await tv.wait(60000);same(!!tv.relay,false,'still holding the button');tv.refuse=null;await tv.offAndOn('Active Standby');same(!!tv.relay,true);tv.press();await tv.wait(3000);yes(tv.up,'Home did not open')});
await test('a helper that was told to stop stays stopped, also while it stands aside',{front:'netflix',ends:true},async tv=>{tv.tripleHome();await tv.wait(15000);same(tv.ended,null);fs.writeFileSync(STATE+'/control.json','{"cmd":"stop"}');await tv.wait(3000);same(tv.ended,0);same(tv.log().slice(-1)[0].event,'controller-exit');await tv.offAndOn('Active Standby');same([!!tv.relay,tv.again||0],[false,0])});

/* 6. The program that reads the remote, and the websocket. */
await test('the program that reads the remote dies, or hangs: it is started again and Home works',{front:'netflix'},async tv=>{for(const how of ['dies','hangs']){const n=tv.relays;if(how==='dies'){tv.say('EXIT 20');tv.relay.die(20,null)}else tv.relayDeaf=true;await tv.wait(3500);tv.relayDeaf=false;await tv.wait(3000);same([how,!!tv.relay,tv.ended],[how,true,null]);yes(tv.relays>n,how);tv.leave();tv.mark();tv.press();await tv.wait(1000);same([how,tv.did(),tv.up],[how,['home'],true])}});
await test('while the remote cannot be read LG\'s clock is kept out, and afterwards ours works',{front:'netflix'},async tv=>{tv.mark();tv.say('EXIT 20');tv.relay.die(20,null);await tv.wait(100);same([(await tv.askSaver('before')).lg,tv.did()],[false,[]]);await tv.wait(5000);same((await tv.askSaver('before')).lg,false);same(tv.page.title,'saver')});
await test('Home pressed while the websocket is away opens, and stays when it is back',{front:'netflix'},async tv=>{await tv.wait(20000);tv.dropSockets();await tv.wait(3000);tv.mark();tv.press();await tv.wait(20000);same([tv.did(),tv.up,tv.sockets.length],[['home'],true,1])});
await test('Home that was already up stays up when the websocket comes back',{front:'netflix'},async tv=>{await tv.wait(20000);tv.press();await tv.wait(3000);tv.mark();tv.dropSockets();await tv.wait(20000);same([tv.did(),tv.up],[[],true])});
await test('an app Home was opening while the websocket was away still gets the screen',{},async tv=>{await tv.wait(20000);tv.press();await tv.wait(3000);tv.dropSockets();await tv.wait(200);tv.pick('netflix',900);await tv.wait(15000);same([tv.up,tv.did().slice(-1)[0]],[false,'arrived netflix'])});
await test('a websocket that stops answering is given up, and the next one works',{front:'netflix'},async tv=>{await tv.wait(20000);tv.socketDeaf=true;await tv.wait(11000);tv.socketDeaf=false;await tv.wait(20000);tv.press();await tv.wait(3000);tv.show(HDMI2);await tv.wait(2000);same([tv.sockets.length,tv.up,tv.did()],[1,false,['home','make way for '+HDMI2]])});

/* 7. Home switched off. */
await test('switched off, the helper leaves the TV alone; switched on, it is back',{front:'netflix'},async tv=>{await tv.wait(20000);await tv.setting('setHomeControl',false);tv.leave();tv.page=null;tv.mark();tv.show('hulu');await tv.wait(5000);tv.show(LG);await tv.wait(5000);tv.press();await tv.wait(3000);tv.show(HDMI2);await tv.wait(3000);same((await tv.askSaver('before')).lg,true);
  for(const kind of ['Active Standby','Suspend']){await tv.sleep(kind);await tv.wake(kind);await tv.wait(40000)}same(tv.did(true),[]);await tv.setting('setHomeControl',true);tv.mark();tv.press();await tv.wait(3000);same([tv.did(),tv.up],[['home'],true])});
await test('switched off while Home is being refused, nothing more is opened',{front:'netflix'},async tv=>{tv.refuse=()=>LOCKED;tv.press();await tv.wait(3000);await tv.setting('setHomeControl',false);tv.refuse=null;tv.mark();await tv.wait(20000);same(tv.did(true),[])});
await test('switched off while the TV wakes, nothing more is opened',{front:'netflix'},async tv=>{for(let d=1500;d<=6500;d+=170){tv.refuse=null;await tv.setting('setHomeControl',true);await tv.sleep('Suspend');const until=tv.now+2300;tv.refuse=()=>tv.now<until?LOCKED:null;const w=tv.wake('Suspend');await tv.wait(d);const s=tv.setting('setHomeControl',false);await tv.wait(450);tv.mark();await w;await s;await tv.wait(20000);same([d,tv.did(true)],[d,[]])}});

console.log((failed?'FAILED ':'passed ')+passed+' of '+(passed+failed));process.exit(failed?1:0)})();
