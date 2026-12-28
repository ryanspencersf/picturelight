// Connect Home to a Philips Hue Bridge.   node tools/connect-lights.js [the bridge's address]   |   node tools/connect-lights.js off
// It shows what would be kept on the TV and stops there. Add --tv to really keep it (or, with off, to forget it).
// The bridge is found by asking the home network for one. Nothing is sent to Philips or anywhere else.
const dgram=require('dgram'),fs=require('fs'),path=require('path'),readline=require('readline'),KEY='gallery-home-lights',sleep=n=>new Promise(r=>setTimeout(r,n));

// Asks the network, for a few seconds, who offers _hue._tcp, and gives back each address that answers.
function find(o){o=Object.assign({to:'224.0.0.251',port:5353,ms:4000},o);
  return new Promise(ok=>{const found={},u=dgram.createSocket('udp4'),q=Buffer.concat([Buffer.from([0,0,0,0,0,1,0,0,0,0,0,0]),Buffer.from('\x04_hue\x04_tcp\x05local\0','latin1'),Buffer.from([0,12,0x80,1])]);let over;
    const done=()=>{if(over)return;over=true;clearInterval(again);u.close();ok(Object.keys(found))},ask=()=>u.send(q,o.port,o.to,()=>{}),again=setInterval(ask,1000);setTimeout(done,o.ms);
    u.on('error',done);u.on('message',(m,from)=>{let r;try{r=records(m)}catch(e){return}if(!r.some(x=>x.type===12&&/^_hue\._tcp\.local$/i.test(x.name)))return;
      const s=r.find(x=>x.type===33),a=r.find(x=>x.type===1&&s&&x.name.toLowerCase()===s.host.toLowerCase());
      // The bridge's own web port is 80; its service record may name the secure one, which the TV cannot use.
      found[(a?a.address:from.address)+(s&&s.port!==443&&s.port!==80?':'+s.port:'')]=1;if(!o.all)setTimeout(done,300)});
    u.bind(0,ask)})}
// The answers in one DNS message. Names may point back to earlier ones.
function records(m){
  function name(i){const w=[];let end=0,hops=0;for(;;){if(i>=m.length||hops>20)throw Error('damaged');const n=m[i];if(!n){end=end||i+1;break}if(n>=192){end=end||i+2;i=(n&63)<<8|m[i+1];hops++;continue}w.push(m.toString('utf8',i+1,i+1+n));i+=n+1}return{text:w.join('.'),end}}
  let i=12;const out=[],count=m.readUInt16BE(6)+m.readUInt16BE(8)+m.readUInt16BE(10);for(let q=m.readUInt16BE(4);q>0;q--)i=name(i).end+4;
  for(let k=0;k<count;k++){const n=name(i),type=m.readUInt16BE(n.end),size=m.readUInt16BE(n.end+8),at=n.end+10,r={name:n.text,type};if(type===12)r.points=name(at).text;if(type===33){r.port=m.readUInt16BE(at+4);r.host=name(at+6).text}if(type===1)r.address=[...m.subarray(at,at+4)].join('.');out.push(r);i=at+size}
  return out}

async function api(host,method,where,body){let r;try{r=await fetch('http://'+host+'/api'+where,{method,body:body&&JSON.stringify(body),signal:AbortSignal.timeout(5000)})}catch(e){throw Error('The bridge at '+host+' does not answer.')}
  const j=await r.json().catch(()=>{throw Error('What is at '+host+' is not a Hue Bridge.')}),no=Array.isArray(j)&&j.find(x=>x.error);if(no){const e=Error('The bridge said: '+no.error.description);e.type=no.error.type;throw e}return j}
// The bridge gives a key only to someone who can reach its button.
async function pair(host,o){o=Object.assign({ms:120000,every:1000},o);for(const end=Date.now()+o.ms;Date.now()<end;await sleep(o.every))try{return(await api(host,'POST','',{devicetype:'tv_home#television'}))[0].success.username}catch(e){if(e.type!==101)throw e}throw Error('The button was not pressed within '+Math.round(o.ms/60000)+' minutes.')}
async function lamps(host,user){const all=await api(host,'GET','/'+user+'/lights');return Object.keys(all).map(id=>({id,name:all[id].name,on:!!all[id].state.on,dims:all[id].state.bri!==undefined,does:all[id].state.xy?'color':all[id].state.ct?'white, warm to cool':'brightness only'}))}

/* What the television keeps. Written and ready, but only ever used when asked for with --tv. The lamps are put back
   before the bridge is forgotten, since afterward nothing could reach them. */
async function onTV(x){const host=/TV_HOST=(\S+)/.exec(fs.readFileSync(path.join(__dirname,'../control/tv.conf'),'utf8'))[1],p=(await(await fetch('http://'+host+':9998/json')).json()).find(p=>p.url.includes('/com.local.galleryhome/'));if(!p)throw Error('Home is not loaded on the TV. Press Home on the remote, then try again.');
  return new Promise((ok,no)=>{const w=new WebSocket(p.webSocketDebuggerUrl);w.onerror=()=>no(Error('could not reach the TV'));w.onopen=()=>w.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:x,returnByValue:true}}));w.onmessage=e=>{w.close();const r=JSON.parse(e.data).result;r&&!r.exceptionDetails?ok(r.result.value):no(Error('the TV refused it'))}})}
const keeping=v=>'window.Lights&&Lights.back();setTimeout(()=>{localStorage.'+(v?'setItem("'+KEY+'",'+JSON.stringify(JSON.stringify(v))+')':'removeItem("'+KEY+'")')+';location.reload()},1500);true';
const store=v=>onTV(keeping(v));

async function main(args){
  const tv=args.includes('--tv'),given=args.find(a=>!a.startsWith('--')),say=console.log;
  if(given==='off'){if(tv){await store(null);say('The lamps are disconnected from the TV.')}else say('This would put the lamps back and take "'+KEY+'" off the TV. Add --tv to do it.');
    return say('The bridge still lists "tv_home#television". It can be removed in the Hue app, under the apps that have access.')}
  if(given&&!/^[\w.-]+(:\d+)?$/.test(given))throw Error('usage: node tools/connect-lights.js [address, such as 192.168.1.20] [--tv]');
  let host=given;if(!host){say('Looking for a Hue Bridge on your network...');const all=await find();if(all.length>1)throw Error('There is more than one bridge. Say which: '+all.join('  or  '));host=all[0];
    if(!host)throw Error('No bridge was found. Its address is in the Hue app, in the bridge\'s own settings. Then: node tools/connect-lights.js <address>\nIf macOS asked whether Terminal may find devices on your network, it has to be allowed.')}
  const about=await api(host,'GET','/config');if(!about.bridgeid)throw Error('What is at '+host+' is not a Hue Bridge.');
  say('Found '+about.name+' at '+host+'.\nPress the round button on top of it. You have two minutes.');const user=await pair(host);say('Connected.\n');
  const list=(await lamps(host,user)).filter(l=>l.dims);if(!list.length)throw Error('The bridge has no lamps that can be dimmed.');
  say('Which side of the screen is each lamp on? l, c or r for left, center or right; Enter leaves it out.\n');
  const rl=readline.createInterface({input:process.stdin,terminal:false}),lines=rl[Symbol.asyncIterator](),chosen=[];
  for(const l of list)for(;;){process.stdout.write('  '+l.name+' ('+l.does+(l.on?'':', off now')+'): ');const a=await lines.next(),z={'':-1,l:0,left:0,c:1,center:1,r:2,right:2}[a.done?'':a.value.trim().toLowerCase()];if(z===undefined){say('  l, c, r or Enter.');continue}if(z>=0)chosen.push({id:l.id,zone:z,name:l.name});break}
  rl.close();if(!chosen.length)return say('\nNo lamps were chosen, so there is nothing to keep.');
  const v={host,user,lamps:chosen};
  if(tv){await store(v);say('\nThe lamps now follow the picture on your TV.')}else say('\nNothing was changed on the TV. This is what would be kept there, as "'+KEY+'":\n'+JSON.stringify(v,null,2)+'\nThe user is a key to your lamps, so do not share it. Add --tv to keep it there.');
  say('In your router, give the bridge a fixed address. If '+host+' changes, the lamps will stop following until this is run again.')}
module.exports={find,records,api,pair,lamps,keeping,main};
if(require.main===module)main(process.argv.slice(2)).then(()=>process.exit(0),e=>{console.log(e.message);process.exit(1)});
