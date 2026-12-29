// Is anything in this copy that belongs to one person's home?   node checks/private.js [folder] [--owner=<the private project>] [--logos-allowed] [--built]
// --built: the folder is a finished Home, not the project.
// Without --owner it looks for what is private anywhere: keys, photos, addresses, home folders. With it, the words to look for are read
// from that person's own files and account while it runs. They are never printed: only the file, the line and the kind.
const fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),opt=process.argv.slice(2),say=k=>(opt.find(a=>a.startsWith('--'+k))||'').split('=')[1];
const root=path.resolve(opt.find(a=>!a.startsWith('--'))||path.join(__dirname,'..')),owner=say('owner'),bad=[],found=new Set();
const git=(at,...a)=>{try{return cp.execFileSync('git',['-C',at,...a],{encoding:'utf8',stdio:['ignore','pipe','ignore'],maxBuffer:3e7}).trim()}catch(e){return''}};
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.name==='.git'?[]:e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
// In a repository, what git would publish; in a plain folder, everything.
const files=(fs.existsSync(root+'/.git')?git(root,'ls-files','-co','--exclude-standard').split('\n').filter(f=>f&&fs.existsSync(path.join(root,f))).map(f=>path.join(root,f)):walk(root)).map(f=>path.relative(root,f));

const RULES=[['a key or token',/BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----(?:\s|\\n)*[A-Za-z0-9+\/=]{30}|client-key["']?\s*[:=]\s*["'][0-9a-f]{16}|refresh_token["']?\s*[:=]\s*["'][\w-]{20}|gh[pousr]_\w{30}/g],
  ['a folder on someone\'s computer',/(?<![\w.])(?:\/Users|\/home)\/(?!someone|you\b|runner|\\)[a-z][\w.-]*/g],['the name of someone\'s photo',/\bown-(?!0123456789)[0-9a-f]{8,}\b/g],
  ['a computer\'s name',/\b[\w-]+\.local\b(?=\W|$)/g,m=>/MacBook|iMac|Mac-?mini|Studio/i.test(m)],['an email address',/\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g,m=>!/example|invalid|\.git$|noreply|@\d/.test(m)],
  ['an address on a home network',/\b(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/g,m=>!/^192\.168\.(0?[01]|49|9[6-9]|1\d\d)\.|^10\.[08]\.0\.|^172\.(16|32)\./.test(m)],
  ['a note between helpers',/\b(?:Design|TV|Site|Setup|Photo|Lights) (?:session|agent)\b|\b(?:photo|lights|repository) agent\b/g]];
const NAMES=/(^|\/)(home-place\.js|samples\.json|known_hosts|tv\.conf|photos\.js|\.DS_Store|\.env)$|^(control|my-photos|photos|releases|archive|upstream|site)\/|\.(ipk|heic|dng|tiff?|pem|key|p12)$/i;

// What only this owner would mind. Nothing here is shown.
const words=[],numbers=[],family=[];let sources=0;
if(owner){const read=f=>{try{const s=fs.readFileSync(path.join(owner,f),'utf8');sources++;return s}catch(e){return null}};
  const add=(kind,w)=>{w=String(w||'').trim();if(w.length>=4&&/[A-Za-z]{3}/.test(w)&&!words.some(x=>x[1]===w))words.push([kind,w])};
  const place=read('design/home-place.js');
  if(place===null){console.log('  FAIL design/home-place.js of the owner could not be read, so their town cannot be looked for');process.exit(1)}
  for(const m of place.matchAll(/["']?\b(name|town|place|city|label|region|mark|county|state|street|zip|postcode|postal)["']?\s*:\s*(["'])((?:(?!\2).){3,80})\2/g))for(const x of [m[3],...m[3].split(/[,/]/)])add('the owner\'s place',x);
  for(const m of place.matchAll(/["']?\b(lat|lon|latitude|longitude)["']?\s*:\s*(-?\d+\.\d+)/g)){const n=m[2];numbers.push(n);const two=(Math.trunc(n*100)/100).toString(),near=(Math.round(n*100)/100).toString();for(const t of [two,near])if(/\.\d\d/.test(t))numbers.push(t)}
  for(const l of Object.values(os.networkInterfaces()).flat()){const m=/^((?:192\.168|10\.\d+|172\.\d+)\.\d+)\.\d+$/.exec(l.address);if(m&&!/^192\.168\.[01]$|^10\.0\.0$/.test(m[1]))numbers.push(m[1]+'.')}
  const kept=words.length;if(!kept||!numbers.length){console.log('  FAIL nothing to look for was found in the owner\'s place file; has its form changed?');process.exit(1)}
  for(const f of ['removed.json','samples.json'])for(const x of JSON.parse(read(f)||'[]'))if(/^own-/.test(x))add('one of the owner\'s photos',x.slice(4));
  add('the owner\'s name',git(owner,'config','user.name'));add('the owner\'s email',git(owner,'config','user.email'));add('the owner\'s account',os.userInfo().username);add('the owner\'s computer',os.hostname().replace(/\.local$/,''));
  for(const l of git(owner,'log','--format=%an%n%ae').split('\n')){add('a name from the history',l);if(!/@/.test(l)&&/ /.test(l)){l.split(' ').forEach(x=>add('a name from the history',x));family.push(l.split(' ').pop())}}
}
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); // whole words, except a family name, which also hides inside web addresses
const lookups=words.map(([k,w])=>[k,new RegExp('(?<![A-Za-z])'+esc(w)+'(?![a-z])','gi')]).concat([...new Set(family)].filter(n=>n.length>4).map(n=>['the owner\'s family name',new RegExp(esc(n),'gi')]),numbers.map(n=>['the owner\'s position',new RegExp('(?<![\\d.])'+esc(n)+'\\d*','g')]));
// The project's own two addresses hold the owner's name, and are public because the owner chose so. Nothing else that holds it is.
const OPEN=/github\.com\/[r]yanspence[r]sf\/picturelight|rnspence[r]\.com\/picturelight/g;
for(const f of files){const full=path.join(root,f);if(NAMES.test(f)&&f!=='checks/private.js')bad.push([f,0,'a private file']);
  const b=fs.readFileSync(full),text=!b.slice(0,8000).includes(0),s=(text?b.toString('utf8'):b.toString('latin1')).replace(OPEN,m=>' '.repeat(m.length));
  if(/\.(jpe?g|png|webp)$/i.test(f)&&(b.includes('Exif\0\0')||b.includes('GPSLatitude')))bad.push([f,0,'a picture with camera data']);
  if(text)for(const [why,re,also] of RULES)for(const m of s.matchAll(re))if((!also||also(m[0]))&&f!=='checks/private.js')bad.push([f,s.slice(0,m.index).split('\n').length,why]);
  for(const [why,re] of lookups){if(!text&&!/name|email|account|computer/.test(why))continue;for(const m of s.matchAll(re))bad.push([f,text?s.slice(0,m.index).split('\n').length:0,why])}}
// What the themes draw with. Beside the owner's project it must also be byte for byte what was committed there, so a photo cannot take its place.
const drawn=f=>{const m=/^(?:design\/)?(art\/(?:edo|folio|luna|terra)\/.+)$/.exec(f);if(!m)return false;if(!owner)return true;try{return cp.execFileSync('git',['-C',owner,'show',(process.env.REV||'HEAD')+':design/'+m[1]],{maxBuffer:3e7,stdio:['ignore','pipe','ignore']}).equals(fs.readFileSync(path.join(root,f)))}catch(e){return false}};
const jpg=files.filter(f=>/\.(jpe?g|webp)$/i.test(f)&&!/^(setup\/screens\/art|docs\/pictures)\//.test(f)&&!drawn(f));for(const f of jpg)bad.push([f,0,'a photograph outside the folders for paintings and screen pictures']);
if(!opt.includes('--logos-allowed')&&!opt.includes('--built')){const m=JSON.parse(fs.readFileSync(path.join(root,'tv-src/marks.json')));for(const a of m.apps)if(!a.id.startsWith('com.webos.'))bad.push(['tv-src/marks.json',0,'a company\'s logo'])}
const lines=[...new Set(bad.map(([f,l,w])=>'  FAIL '+f+(l?':'+l:'')+'  '+w))];if(lines.length)console.log(lines.join('\n'));
console.log(lines.length?'  '+lines.length+' things to look at':'  ok   nothing private in '+files.length+' files'+(owner?', looked for '+words.length+' of the owner\'s words and '+numbers.length+' positions':''));process.exit(lines.length?1:0);
