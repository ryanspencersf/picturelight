// Local preview of design/, this Mac only. The owner's own photos and the Album theme are added here, on the way out, so
// they can be tried in the browser without ever being in design/, which is what gets published. With ?public only the starred ones
// (samples.json, chosen on the review page) are shown, as a visitor to the public demo would see it.
const http=require('http'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'design'),own=path.join(__dirname,'photos');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
const read=f=>{try{return fs.readFileSync(f,'utf8')}catch(e){return''}};
const list=f=>{try{return JSON.parse(read(path.join(__dirname,f)))}catch(e){return[]}};
function album(pub){const p=read(own+'/photos.js');if(!p)return'';const gone=list('removed.json');return p+(pub?'ART=ART.filter(function(a){return!a.own||('+JSON.stringify(list('samples.json'))+').indexOf(a.file)>=0});':'')+'ART=ART.filter(function(a){return('+JSON.stringify(gone)+').indexOf(a.file)<0});'}
http.createServer((q,r)=>{const u=new URL(q.url,'http://x');let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';
  const send=(b,t)=>r.writeHead(200,{'Content-Type':t||types[path.extname(p)]||'application/octet-stream','Cache-Control':'no-store'}).end(b),here=/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(q.headers.host||'');
  if(here&&p==='/own/photos.js')return send(album(u.searchParams.has('public')));if(here&&p==='/own/album.js')return send(read(path.join(__dirname,'tv-src/album.js')));
  const m=/^\/photos\/([0-9a-f]+(?:-s)?\.jpg)$/.exec(p);if(here&&m)return fs.readFile(own+'/'+m[1],(e,b)=>e?r.writeHead(404).end():send(b));
  const f=path.join(root,p);if(!f.startsWith(root+path.sep))return r.writeHead(403).end();
  fs.readFile(f,(e,b)=>{if(e)return r.writeHead(404).end();
    const pub=u.searchParams.has('public');if(here&&p==='/index.html'&&!pub)b=String(b).replace('<script src="marks.js"></script>','<script src="new/try.js"></script>$&'); // moves the time of day
    if(here&&p==='/index.html'&&fs.existsSync(own+'/photos.js')&&(!pub||list('samples.json').length))b=String(b).replace('<script src="library.js"></script>','$&<script src="own/photos.js'+(pub?'?public':'')+'"></script>').replace('<script src="keys.js"></script>','<script src="own/album.js"></script>$&');
    send(b)})}).listen(+process.env.PORT||4173,'127.0.0.1');
