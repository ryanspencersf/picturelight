// What a quick reading would miss: syntax the TV's Chrome 79 or Node 8 cannot run, private things, and weight.
const fs=require('fs'),path=require('path'),cp=require('child_process'),dir=path.resolve(__dirname,'..',process.argv[2]||'tv-next'),T=JSON.parse(fs.readFileSync(__dirname+'/targets.json'));let bad=[],size=0;
const strip=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:"'\\])\/\/[^\n]*/g,'$1').replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g,'""');
for(const f of fs.readdirSync(dir)){const p=path.join(dir,f);if(!/\.(js|css|html)$/.test(f))continue;const s=fs.readFileSync(p,'utf8');size+=s.length;
  if(f.endsWith('.js')){try{cp.execFileSync('node',['--check',p],{stdio:'pipe'})}catch(e){bad.push(f+': does not parse')}const c=strip(s);
    for(const [re,w] of [[/\?\.[A-Za-z_[(]/,'optional chaining'],[/\?\?/,'?? operator'],[/\.replaceAll\(|\.at\(-|Object\.hasOwn|structuredClone|\.isWellFormed|Promise\.any/,'a newer built-in'],[/\|\|=|&&=/,'logical assignment'],[/hourCycle/,'hourCycle, which 2020 televisions ignore,']])if(re.test(c))bad.push(f+': '+w+' does not run on the TV')}
  if(f.endsWith('.css'))for(const [re,w] of [[/[;{\s]inset\s*:/,'inset'],[/aspect-ratio\s*:/,'aspect-ratio'],[/:is\(|:where\(|:has\(/,':is, :where or :has'],[/(^|[;{\s])gap\s*:/,'flex gap']])if(re.test(s.replace(/\/\*[\s\S]*?\*\//g,'')))bad.push(f+': '+w+' is not in Chrome 79');
  if(/client-key|BEGIN (RSA|OPENSSH)|refresh_token["']?\s*:\s*["'][A-Za-z0-9_-]{20}/.test(s))bad.push(f+': looks like it holds a key')}
// The owner's photos are for their own TV. Nothing that is, or could be, published may hold them.
try{const kept=cp.execFileSync('git',['ls-files','photos','my-photos','design/home-place.js'],{cwd:path.join(__dirname,'..'),encoding:'utf8'}).trim();if(kept)bad.push('private files are in the shared history: '+kept.split('\n')[0])}catch(e){}
if(fs.existsSync(path.join(__dirname,'../design/photos')))bad.push('the owner\'s photos are inside design/, which is the public site');
const page=fs.readFileSync(dir+'/index.html','utf8');if(/(src|href)="https?:/.test(page))bad.push('index.html fetches something from the internet before it can draw');
if(size/1024>T.codeKB)bad.push('code is '+Math.round(size/1024)+' KB, over '+T.codeKB);
console.log(bad.length?bad.map(x=>'  FAIL '+x).join('\n'):'  ok   syntax, private things, and weight ('+Math.round(size/1024)+' KB of '+T.codeKB+')');process.exit(bad.length?1:0);
