// Connect Home to a Spotify account.   node tools/connect-spotify.js <client id>   |   node tools/connect-spotify.js off
// You sign in on Spotify's own page. The sign-in it gives back goes straight to the TV and is not kept on this computer.
const http=require('http'),crypto=require('crypto'),fs=require('fs'),path=require('path'),cp=require('child_process');
const host=/TV_HOST=(\S+)/.exec(fs.readFileSync(path.join(__dirname,'../control/tv.conf'),'utf8'))[1],id=process.argv[2],PORT=8898,BACK='http://127.0.0.1:'+PORT+'/callback';
async function onTV(x){const p=(await(await fetch('http://'+host+':9998/json')).json()).find(p=>p.url.includes('/com.local.galleryhome/'));if(!p)throw Error('Home is not loaded on the TV. Press Home on the remote, then try again.');
  return new Promise((ok,no)=>{const w=new WebSocket(p.webSocketDebuggerUrl);w.onerror=()=>no(Error('could not reach the TV'));w.onopen=()=>w.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:x,returnByValue:true}}));w.onmessage=e=>{w.close();const r=JSON.parse(e.data).result;r&&!r.exceptionDetails?ok(r.result.value):no(Error('the TV refused it'))}})}
const store=v=>onTV('localStorage.'+(v?'setItem("gallery-home-spotify",'+JSON.stringify(JSON.stringify(v))+')':'removeItem("gallery-home-spotify")')+';setTimeout(()=>location.reload(),200);true');
const stop=(m,c)=>{console.log(m);process.exit(c)};
(async()=>{
  if(id==='off'){await store(null);return stop('Spotify is disconnected from the TV.',0)}
  if(!/^[0-9a-f]{32}$/.test(id||''))return stop('usage: node tools/connect-spotify.js <client id>, 32 letters and numbers from developer.spotify.com',1);
  await onTV('1');const verifier=crypto.randomBytes(48).toString('base64url'),state=crypto.randomBytes(12).toString('base64url');
  const url='https://accounts.spotify.com/authorize?'+new URLSearchParams({client_id:id,response_type:'code',redirect_uri:BACK,state,scope:'user-read-playback-state user-modify-playback-state user-read-recently-played',code_challenge_method:'S256',code_challenge:crypto.createHash('sha256').update(verifier).digest('base64url')});
  http.createServer(async(q,r)=>{const u=new URL(q.url,BACK);if(u.pathname!=='/callback')return r.writeHead(404).end();
    const say=(m,c)=>{r.writeHead(200,{'Content-Type':'text/html; charset=utf-8',Connection:'close'});r.end('<body style="font:24px system-ui;margin:15vh auto;max-width:560px">'+m,()=>stop(m,c))};
    if(u.searchParams.get('state')!==state||!u.searchParams.get('code'))return say('Spotify was not connected. You can close this page.',1);
    try{const j=await(await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams({grant_type:'authorization_code',code:u.searchParams.get('code'),redirect_uri:BACK,client_id:id,code_verifier:verifier})})).json();if(!j.refresh_token)throw Error('Spotify gave no sign-in');
      await store({id,refresh:j.refresh_token});say('Spotify is connected to your TV. You can close this page.',0)}catch(e){say('Not connected: '+e.message,1)}
  }).listen(PORT,'127.0.0.1',()=>{console.log('Sign in to Spotify in the browser window that just opened.');cp.spawn('open',[url])});
  setTimeout(()=>stop('No sign-in within five minutes.',1),300000)})().catch(e=>stop(e.message,1));
