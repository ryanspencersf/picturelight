// The room, to look at: Home on a screen with three lamps around it.   node lights/serve.js [port]
// This Mac only. The Home in it is the real one from design/, with tv-src/lights.js added the way a build would add it,
// talking to a pretend bridge. Nothing is written, and the owner's town and photos are not part of it.
const http=require('http'),fs=require('fs'),path=require('path'),bridge=require('./pretend-bridge'),R=path.join(__dirname,'..'),T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.ttf':'font/ttf'};
const text=f=>fs.readFileSync(path.join(R,f),'utf8');
// o.tv: with everything a television adds, for the tests. o.pictures: script that replaces the picture library.
function home(o){let p=text('design/index.html');const put=(a,b)=>{if(p.split(a).length!==2)throw Error('design/index.html has changed: '+a);p=p.replace(a,()=>b)},s=(...f)=>f.map(x=>'<script src="'+x+'"></script>').join('');
  p=p.replace(/<script>\/\* The owner.*?<\/script>/s,'');if(/home-place/.test(p))throw Error('design/index.html has changed: the owner\'s town');
  put(s('hint.js'),'');put(s('panel.js'),(o.tv?s('../tv/tv-shell.js'):'')+s('../glow.js','../tv/lights.js','panel.js'));
  if(o.tv){p=p.replace(/<link rel="(?:stylesheet|preconnect)" href="https:\/\/[^>]*>/g,'');put('<div id="frame">','<div id="frame" class="away">');put('</head>','<link rel="stylesheet" href="../tv/tv.css">'+s('../tv/tv-first.js')+'</head>');put(s('platform.js'),s('../tv/spotify.js','../tv/platform-webos.js','platform.js'))}
  if(o.pictures)put(s('library.js'),s('library.js')+'<script>'+o.pictures+'</script>');return p}
function serve(o){o=o||{};return new Promise((ok,no)=>{
  const s=http.createServer((q,r)=>{const p=decodeURIComponent(q.url.split('?')[0]),send=(b,t)=>r.writeHead(200,{'Content-Type':T[t]||'application/json','Cache-Control':'no-store'}).end(b);let m;
    try{if(p==='/')return send(text('lights/preview.html'),'.html');if(p==='/bridge')return send(JSON.stringify(o.bridge||''));
      if(p==='/glow.js')return send('window.GLOW='+text('lights/glow.json'),'.js');if(p==='/home/')return send(home(o),'.html');
      if((m=/^\/(home|tv)\/((?:[\w-]+\/)?[\w-]+\.(?:js|css|png|jpg|ttf))$/.exec(p))&&!/home-place|photos/.test(p))return send(fs.readFileSync(path.join(R,m[1]==='tv'?'tv-src':'design',m[2])),path.extname(p))
    }catch(e){if(e.code!=='ENOENT'){console.log(e.message);return r.writeHead(500).end(e.message)}}r.writeHead(404).end()});
  s.on('error',no);s.listen(o.port||0,'127.0.0.1',()=>ok({url:'http://127.0.0.1:'+s.address().port+'/',close:()=>{s.close();s.closeAllConnections()}}))})}
module.exports=serve;
if(require.main===module)bridge().then(b=>serve({port:+process.argv[2]||4196,bridge:b.host})).then(w=>console.log('The room is at '+w.url),e=>{console.log(e.code==='EADDRINUSE'?'That port is taken. Give another: node lights/serve.js 4197':e.message);process.exit(1)});
