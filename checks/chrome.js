// A small driver for headless Chrome, so the checks need nothing installed beyond Chrome and Node.
const cp=require('child_process'),fs=require('fs'),os=require('os'),path=require('path'),http=require('http');
const BIN=process.env.CHROME||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome-stable','/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(p=>fs.existsSync(p));
const EXTRA=process.platform!=='linux'?[]:['--disable-dev-shm-usage'].concat(process.env.CI?['--no-sandbox']:[]),sleep=n=>new Promise(r=>setTimeout(r,n));
function serve(root){return new Promise(ok=>{const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.ttf':'font/ttf'};
  const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(root,p);if(!f.startsWith(root+path.sep))return r.writeHead(403).end();fs.readFile(f,(e,b)=>e?r.writeHead(404).end():r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'}).end(b))}).listen(0,'127.0.0.1',()=>ok({url:'http://127.0.0.1:'+s.address().port+'/',close:()=>s.close()}))})}
// A test that is cut short must not leave its browser running: twenty of them once slowed this computer to a crawl. Each
// browser dies with the test that started it, and any that slipped through are swept up by the next one.
const open=new Set();function shut(){open.forEach(p=>{try{p.kill('SIGKILL')}catch(e){}})}process.on('exit',shut);for(const s of ['SIGINT','SIGTERM','SIGHUP','SIGALRM'])process.on(s,()=>process.exit(1));
function sweep(){try{for(const l of cp.execFileSync('ps',['-Ao','pid,ppid,command'],{encoding:'utf8',maxBuffer:3e7}).split('\n')){const m=/^\s*(\d+)\s+1\s.*--headless=new.*home-check-/.exec(l);if(m&&!/--type=/.test(l))try{process.kill(+m[1],'SIGKILL')}catch(e){}}}catch(e){}}
async function launch(){
  if(!BIN)throw Error('Google Chrome was not found. Install it, or set CHROME to where it is.');
  sweep();
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'home-check-')),p=cp.spawn(BIN,['--headless=new','--remote-debugging-port=0','--user-data-dir='+dir,'--window-size=1920,1080','--hide-scrollbars','--no-first-run','--mute-audio',...EXTRA,'about:blank'],{stdio:'ignore'});open.add(p);
  let port;for(let i=0;i<300&&!port;i++){await sleep(100);try{port=fs.readFileSync(dir+'/DevToolsActivePort','utf8').split('\n')[0]}catch(e){}}if(!port)throw Error('Chrome did not start');
  async function page(before){
    const t=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json(),w=new WebSocket(t.webSocketDebuggerUrl),wait={},errors=[];let n=0;await new Promise(r=>w.onopen=r);
    w.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&wait[m.id]){wait[m.id](m);delete wait[m.id]}if(m.method==='Runtime.exceptionThrown'){const d=m.params.exceptionDetails;errors.push((d.exception&&d.exception.description||d.text).split('\n')[0]+' @ '+String(d.url).split('/').pop()+':'+d.lineNumber)}};
    const send=(method,params)=>new Promise(r=>{const id=++n;wait[id]=r;w.send(JSON.stringify({id,method,params:params||{}}))});
    await send('Runtime.enable');await send('Page.enable');if(before)await send('Page.addScriptToEvaluateOnNewDocument',{source:before});
    const run=async x=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result&&r.result.exceptionDetails)throw Error(r.result.exceptionDetails.exception.description.split('\n')[0]);return r.result&&r.result.result.value};
    return{errors,run,go:async u=>{await send('Page.navigate',{url:u});await sleep(300)},close:()=>fetch('http://127.0.0.1:'+port+'/json/close/'+t.id).catch(()=>{})}}
  return{page,port,close:()=>{open.delete(p);p.kill();setTimeout(()=>fs.rmSync(dir,{recursive:true,force:true}),500)}}}
module.exports={serve,launch,sleep};
