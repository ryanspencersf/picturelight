#!/usr/bin/env python3
# Turn a folder of the person's own photos into pictures for Home.   python3 tools/photos.py <folder>   |   tools/photos.py off
# Landscape only, cut to the screen's shape, 3840 wide and as sharp as the original allows. They go into photos/, which
# is never in git and never on the website; the next ./release.sh takes them to the TV. The originals are only read.
import sys,os,json,re,hashlib,shutil,calendar
from PIL import Image,ImageOps,ImageFilter
import numpy as np
root=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');out=os.path.join(root,'photos');W,H=3840,2280 # a little taller than the screen, for the slow drift
if len(sys.argv)!=2:sys.exit('usage: photos.py <folder>, or photos.py off')
shutil.rmtree(out,ignore_errors=True)
if sys.argv[1]=='off':sys.exit('Home goes back to its own pictures at the next release.')
src=os.path.abspath(os.path.expanduser(sys.argv[1]));os.makedirs(out);notes={}
try:notes=json.load(open(os.path.join(src,'notes.json')))   # optional, by file name: {"at":"50% 40%","title":"","tags":["sea"]}
except FileNotFoundError:pass
def colour(rgb):return'#%02x%02x%02x'%tuple(int(round(v)) for v in rgb)
# The month it was taken, if the camera wrote it down.
def taken(im):
    m=re.match(r'(\d{4}):(\d\d)',str(im.getexif().get_ifd(0x8769).get(36867,'')))
    return '%s %s'%(calendar.month_name[int(m.group(2))],m.group(1)) if m and 0<int(m.group(2))<13 else ''
made=[];skipped=[]
for f in sorted(os.listdir(src)):
    if not re.search(r'\.(jpe?g|png|tiff?|webp)$',f,re.I):continue
    n=notes.get(f,{});im0=Image.open(os.path.join(src,f));im=ImageOps.exif_transpose(im0)
    if im.width<=im.height or im.width<2560:skipped.append(f+(' is upright' if im.width<=im.height else ' is too small'));continue
    icc=im.info.get('icc_profile')
    if icc:
        import io
        from PIL import ImageCms
        try:im=ImageCms.profileToProfile(im,ImageCms.ImageCmsProfile(io.BytesIO(icc)),ImageCms.createProfile('sRGB'),outputMode='RGB')
        except Exception:im=im.convert('RGB')
    else:im=im.convert('RGB')
    at=[float(v)/100 for v in re.findall(r'[\d.]+',n.get('at','50% 50%'))][:2];w=min(W,im.width);h=round(w*H/W)
    im=ImageOps.fit(im,(w,h),Image.LANCZOS,centering=tuple(at));name=hashlib.sha1(f.encode()).hexdigest()[:10]
    im.save(out+'/'+name+'.jpg',quality=87,optimize=True,progressive=False);im.resize((960,round(960*h/w)),Image.LANCZOS).save(out+'/'+name+'-s.jpg',quality=84,optimize=True)
    a=np.asarray(im.resize((192,114),Image.BOX)).astype(float);v=a/255;y=np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4)@np.array([.2126,.7152,.0722])
    lum=[y[3:15,8:40],y[3:15,150:186],y[88:110,8:66],y[88:110,126:184]];mean=a.reshape(-1,3).mean(0);m=float(y.mean())
    made.append({'file':'own-'+name,'src':'photos/'+name+'.jpg','small':'photos/'+name+'-s.jpg','title':n.get('title') or taken(im0),'artist':n.get('artist',''),'place':'','kind':'photograph','own':True,'tags':n.get('tags',['own']),'at':'50% 50%',
        'light':'bright' if m>.3 else 'dusk' if m>.1 else 'dark','wall':colour(mean*.3+12),'tone':colour(mean),'lum':[round(float(q.mean()),3) for q in lum]})
open(out+'/photos.js','w').write('// The owner\'s own photos. Private: made by tools/photos.py, never published.\n'+json.dumps(made)+'.forEach(function(a){ART.push(a)});\n')
size=sum(os.path.getsize(out+'/'+f) for f in os.listdir(out))/1e6
print('%d photos ready, %d MB.'%(len(made),size));[print('left out: '+s) for s in skipped]
if size>300:print('That is a lot for the TV. Aim for 100 photos or fewer.')
