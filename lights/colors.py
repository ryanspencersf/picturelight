#!/usr/bin/env python3
# Work out the three colors each built-in picture gives the room, once, on this computer.   python3 lights/colors.py
# Writes lights/glow.json: {file: [[r,g,b,brightness] left, center, right]}. The sum itself is thirds() in tv-src/lights.js,
# taken from there and run by Node, so there is only one of it. Run this again after changing it, or after adding pictures.
# Small copies are kept in a temporary folder. Only a missing one is asked for, one every few seconds, waiting when told to.
import json,re,os,time,hashlib,subprocess,tempfile,urllib.request,urllib.parse,urllib.error
from PIL import Image
here=os.path.dirname(os.path.abspath(__file__));keep=os.path.join(tempfile.gettempdir(),'tv-home-thumbs')
def library():return[json.loads(x) for x in re.findall(r'^\s*(\{"file".*\}),?\s*$',open(here+'/../design/library.js',encoding='utf8').read(),re.M)]
def small(f):return keep+'/'+hashlib.sha1(f.encode()).hexdigest()[:16]+'.jpg'
def fetch(f):
    u='https://commons.wikimedia.org/wiki/Special:FilePath/'+urllib.parse.quote(f)+'?width=330' # one of the sizes Wikimedia keeps ready
    refused=0
    while True:
        time.sleep(4)
        try:b=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'tv-home-colors/1.0 (personal project)'}),timeout=30).read();break
        except urllib.error.HTTPError as e:
            if e.code not in(429,503):raise
            refused+=1
            if refused>5:raise SystemExit('Wikimedia is still refusing. Run this again later; it goes on from here.')
            after=e.headers.get('Retry-After') or '';rest=max(60*refused,int(after) if after.isdigit() else 0);print('asked to wait, resting',rest,'seconds',flush=True);time.sleep(rest)
    open(small(f)+'.new','wb').write(b);os.replace(small(f)+'.new',small(f))
# What fills the screen: less the paper some scans show, and around the focal point.
def screen(a):
    im=Image.open(small(a['file'])).convert('RGB');w,h=im.size;t=a.get('trim',0)/100;im=im.crop((round(w*t),round(h*t),round(w-w*t),round(h-h*t)));w,h=im.size
    W=min(w,h*16/9);H=W*9/16;x,y=[float(v.strip('%'))/100*r for v,r in zip(a['at'].split(),(w-W,h-H))];return im.crop([round(v) for v in(x,y,x+W,y+H)])
def thirds(ims):
    js=open(here+'/../tv-src/lights.js',encoding='utf8').read();js=js[js.index('  function light(v)'):js.index('  // Only the part that fills the screen')]
    run=js+';var s="";process.stdin.on("data",function(d){s+=d}).on("end",function(){console.log(JSON.stringify(JSON.parse(s).map(function(d){return thirds(d,48,27)})))})'
    return json.loads(subprocess.run(['node','-e',run],input=json.dumps([list(im.resize((48,27),Image.BOX).convert('RGBA').tobytes()) for im in ims]),capture_output=True,text=True,check=True).stdout)
if __name__=='__main__':
    os.makedirs(keep,exist_ok=True);all=library()
    for a in all:
        if not os.path.exists(small(a['file'])):fetch(a['file'])
    done=dict(zip([a['file'] for a in all],thirds([screen(a) for a in all])));out=here+'/glow.json'
    json.dump(done,open(out+'.new','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'));os.replace(out+'.new',out);print(len(done),'pictures')
