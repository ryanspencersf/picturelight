# Build the TV's Home: the themes from design/, unchanged, plus tv-src/. usage: build-home.py <out dir> <app id> <version> <title>
import os,re,json,shutil,sys
h=os.path.dirname(os.path.abspath(__file__));D,T,A=h+'/design',h+'/tv-src',h+'/tv-app';OUT,ID,VER,TITLE=sys.argv[1:5];O=os.path.join(h,OUT)
shutil.rmtree(O,ignore_errors=True);os.makedirs(O)
for f in os.listdir(D):
    if re.search(r'\.(js|css)$',f) and f!='hint.js':shutil.copy(D+'/'+f,O)
shutil.copy(A+'/icon.png',O)
if os.path.isdir(D+'/art'):shutil.copytree(D+'/art',O+'/art',ignore=shutil.ignore_patterns('.*')) # what the themes draw with
for f in('tv-first.js','more-marks.js','spotify.js','platform-webos.js','tv-shell.js','tv.css'):shutil.copy(T+'/'+f,O)
# A curved shape more than 64 units across is drawn the slow way, and a page with several of those is drawn in another way altogether. Each time that
# changes, everything on the screen is drawn afresh, which stops the TV for most of a second. So every mark is written small; it looks the same.
NUM=r'[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?'
def small(box,body):
    k=60/max(float(x) for x in box.split()[2:])
    if k>=60/64:return box,body
    n=lambda x:('%.4f'%(float(x)*k)).rstrip('0').rstrip('.')
    def path(d):
        out=''
        for c,a in re.findall(r'([a-zA-Z])([^a-zA-Z]*(?:e[-+]?\d+[^a-zA-Z]*)*)',d):
            if c in'aA': # how far it is turned and its two flags are not lengths
                l=re.findall(r'(%s)[\s,]*(%s)[\s,]*(%s)[\s,]*([01])[\s,]*([01])[\s,]*(%s)[\s,]*(%s)'%((NUM,)*5),a);out+=c+' '.join(' '.join((n(x[0]),n(x[1]),x[2],x[3],x[4],n(x[5]),n(x[6]))) for x in l)
            else:out+=c+' '.join(n(x) for x in re.findall(NUM,a))
        return out
    body=re.sub(r'(?<= d=")[^"]*',lambda g:path(g.group()),body)
    body=re.sub(r'(?<= )(points|cx|cy|rx|ry|r|x|y|width|height)="([^"]*)"',lambda g:g.group(1)+'="'+' '.join(n(x) for x in re.findall(NUM,g.group(2)))+'"',body)
    return ' '.join(n(x) for x in box.split()),re.sub(r'translate\(([^)]*)\)',lambda g:'translate('+' '.join(n(x) for x in re.findall(NUM,g.group(1)))+')',body)
m=json.load(open(T+'/marks.json'));marks={}
if os.path.exists(T+'/brand-marks.json') and not os.environ.get('NO_LOGOS'): # from tools/get-logos.js, never in git
    b=json.load(open(T+'/brand-marks.json'));m={k:m[k]+b[k] for k in('apps','symbols')}
for a,x in zip(m['apps'],m['symbols']):
    g=re.match(r'<symbol[^>]*viewBox="([^"]+)"[^>]*>(.*)</symbol>$',x,re.S);box,body=small(g.group(1),g.group(2));marks[a['id']]={'box':box,'ratio':a['ratio'],'body':body}
open(O+'/tv-marks.js','w').write('window.MARKS='+json.dumps(marks)+';\n')
p=open(D+'/index.html').read()
# Themes the owner has not approved yet stay out of the real Home; the test copy still has them.
held=[] if ID.endswith('gallerylab') else json.load(open(T+'/held-themes.json'))
for x in held:
    n=p.count('src="%s.js"'%x)+p.count('href="%s.css"'%x)
    if not n and "id:'%s'"%x not in open(O+'/themes.js').read():continue # not in the design just now
    assert n>=1,'held theme only half there: '+x
    p=re.sub(r'<script src="%s\.js"></script>|<link rel="stylesheet" href="%s\.css">'%(x,x),'',p)
    l=open(O+'/themes.js').read();l2,c=re.subn(r",?\s*\{id:'%s'[^}]*\}"%x,'',l);assert c==1,x+' is not in the theme list';open(O+'/themes.js','w').write(l2)
def put(a,b): # exactly once, so a change in the design is noticed
    global p
    assert p.count(a)==1,(p.count(a),a);p=p.replace(a,b)
# Every picture there is, less the ones taken out on the review page (tools/review.js).
gone=json.load(open(h+'/removed.json')) if os.path.exists(h+'/removed.json') else [];own=h+'/photos/photos.js' if not ID.endswith('gallerylab') else '' # too big to keep two copies on the TV
open(O+'/photos.js','w').write((open(own).read() if os.path.exists(own) else '')+'ART=(function(gone){return ART.filter(function(a){return gone.indexOf(a.file)<0})})('+json.dumps(gone)+');\n')
if os.path.exists(own):
    shutil.copy(T+'/album.js',O);put('<script src="keys.js"></script>','<script src="album.js"></script><script src="keys.js"></script>')
    shutil.copytree(h+'/photos',O+'/photos',ignore=shutil.ignore_patterns('photos.js','held.json','.*',*[x[4:]+'*' for x in gone if x.startswith('own-')]))
put('<script src="library.js"></script>','<script src="library.js"></script><script src="photos.js"></script>')
put('<script src="hint.js"></script>','');put('<div id="frame">','<div id="frame" class="away">');put('</head>','<link rel="stylesheet" href="tv.css"><script src="tv-first.js"></script></head>')
put('<script src="logos.js"></script>','<script src="tv-marks.js"></script><script src="logos.js"></script><script src="more-marks.js"></script>');put('<script src="platform.js"></script>','<script src="spotify.js"></script><script src="platform-webos.js"></script><script src="platform.js"></script>');put('<script src="panel.js"></script>','<script src="tv-shell.js"></script><script src="panel.js"></script>')
# Nothing is fetched to draw the first picture: fonts are here, and one script and one stylesheet are read, not forty.
p=re.sub(r'<link rel="(?:stylesheet|preconnect)" href="https://[^>]*>','',p);p=re.sub(r'<script>/\* The owner.*?</script>','<script src="home-place.js"></script>' if os.path.exists(O+'/home-place.js') else '',p,flags=re.S)
shutil.copytree(T+'/fonts',O+'/fonts')
css=re.findall(r'<link rel="stylesheet" href="([\w.-]+)">',p);js=[x for x in re.findall(r'<script src="([\w.-]+)"></script>',p) if x!='tv-first.js']
assert len(js)>20 and len(css)>4 and 'http' not in ''.join(css+js)
open(O+'/home.css','w').write(re.sub(r'@font-face\{font-family:"Geist"[^}]*\}\n','',''.join(open(O+'/'+f).read()+'\n' for f in ['fonts/fonts.css']+css)))
open(O+'/home.js','w').write(''.join('/* '+f+' */\n'+open(O+'/'+f).read()+'\n;' for f in js))
first=open(O+'/tv-first.js').read()
for f in css:p=p.replace('<link rel="stylesheet" href="%s">'%f,'<link rel="stylesheet" href="home.css">' if f==css[0] else '')
for f in js:p=p.replace('<script src="%s"></script>'%f,'<script src="home.js"></script>' if f==js[-1] else '')
p=p.replace('<script src="tv-first.js"></script>','<script>'+first+'</script>')
for f in css+js+['tv-first.js']:os.remove(O+'/'+f)
for f in os.listdir(O):
    if re.search(r'\.(js|css)$',f) and f not in('home.js','home.css'):os.remove(O+'/'+f)
open(O+'/index.html','w').write(re.sub(r'<title>.*?</title>','<title>Home</title>',p))
for f in('LICENSE','CREDITS.md'):
    if os.path.exists(h+'/'+f):shutil.copy(h+'/'+f,O+'/'+f.split('.')[0]+'.txt')
json.dump({"id":ID,"version":VER,"vendor":"local","type":"web","main":"index.html","title":TITLE,"icon":"icon.png","largeIcon":"icon.png","bgColor":"#000000","resolution":"1920x1080","disableBackHistoryAPI":True,"noSplashOnLaunch":True,"spinnerOnLaunch":False,"requiredACG":["application.launcher","externalinput.query"],"defaultWindowType":"popup","transparent":True,"keepAlive":True,"handlesRelaunch":True,"supportGIP":True},open(O+'/appinfo.json','w'),indent=2)
print('built',ID,VER,len(os.listdir(O)),'files')
