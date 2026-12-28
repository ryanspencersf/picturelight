// A private page on this computer for going through every picture Home can show, and taking out the ones not loved.
// usage: node tools/review.js   then open http://localhost:4180. Choices go into removed.json; the next release uses them.
const http=require('http'),fs=require('fs'),path=require('path'),vm=require('vm'),root=path.join(__dirname,'..'),LIST=root+'/removed.json',STARS=root+'/samples.json',LIB=root+'/design/library.js',MARK=/\/\*GONE\*\/.*?\/\*END\*\//;
// The built-in ones are taken out of the library itself, so the preview, the TV and the site can never disagree.
function sync(l){const s=fs.readFileSync(LIB,'utf8'),n=s.replace(MARK,()=>'/*GONE*/'+JSON.stringify(l.filter(f=>!f.startsWith('own-')))+'/*END*/');if(!MARK.test(s))throw Error('library.js has lost its list');if(n!==s)fs.writeFileSync(LIB,n)}
function pictures(){const c={window:{},console};vm.createContext(c);vm.runInContext(fs.readFileSync(root+'/design/marks.js','utf8')+fs.readFileSync(LIB,'utf8').replace(MARK,'/*GONE*/[]/*END*/')+(fs.existsSync(root+'/photos/photos.js')?fs.readFileSync(root+'/photos/photos.js','utf8'):''),c);
  return c.ART.map(a=>({file:a.file,title:a.title,by:[a.artist,a.place].filter(Boolean).join(', '),group:a.own?'mine':a.kind==='painting'?'paintings':'photographs',at:a.at,small:/\?width=3840$/.test(a.src)?a.src.replace(/3840$/,640):a.small||a.src,big:/\?width=3840$/.test(a.src)?a.src.replace(/3840$/,1920):a.src}))}
const read=f=>{try{return JSON.parse(fs.readFileSync(f))}catch(e){return[]}},removed=()=>read(LIST),starred=()=>read(STARS);
http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),send=(b,t)=>r.writeHead(200,{'Content-Type':t,'Cache-Control':'no-store'}).end(b);
  if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(q.headers.host||''))return r.writeHead(403).end();
  if(u==='/')return send(fs.readFileSync(__dirname+'/review.html'),'text/html; charset=utf-8');
  if(u==='/pictures')return send(JSON.stringify({pictures:pictures(),removed:removed(),starred:starred()}),'application/json');
  if(u==='/set'&&q.method==='POST'&&/json/.test(q.headers['content-type']||'')){let b='';q.on('data',d=>b+=d).on('end',()=>{try{const {file,out,star}=JSON.parse(b);if(star!==undefined){if(!/^own-[0-9a-f]+$/.test(file))throw 0;const s=starred().filter(f=>f!==file);if(star)s.push(file);fs.writeFileSync(STARS,JSON.stringify(s,null,1)+'\n');return send('{}','application/json')}const l=removed().filter(f=>f!==file);if(out)l.push(file);fs.writeFileSync(LIST,JSON.stringify(l,null,1)+'\n');sync(l);send('{}','application/json')}catch(e){r.writeHead(400).end()}});return}
  const m=/^\/photos\/([0-9a-f]+(?:-s)?\.jpg)$/.exec(u);if(m)return fs.readFile(root+'/photos/'+m[1],(e,b)=>e?r.writeHead(404).end():send(b,'image/jpeg'));
  r.writeHead(404).end()}).listen(+process.env.PORT||4180,'127.0.0.1',()=>console.log('http://localhost:'+(process.env.PORT||4180)));
