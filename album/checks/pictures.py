# Plain test pictures, made from nothing: no real photo is ever used.   pictures.py <folder>
import sys,io
from PIL import Image,ImageDraw
out=sys.argv[1]
def make(w,h,a,b,mark=True):
    im=Image.linear_gradient('L').resize((w,h));im=Image.merge('RGB',[im.point(lambda v,x=x,y=y:int(x+(y-x)*v/255)) for x,y in zip(a,b)]);d=ImageDraw.Draw(im)
    if mark: # red top left, green top right, blue bottom left, so turning and cutting can be seen
        s=min(w,h)//5
        for box,c in(((0,0,s,s),(230,30,30)),((w-s,0,w,s),(30,200,30)),((0,h-s,s,h),(30,30,230))):d.rectangle(box,fill=c)
    return im
def exif(o=1,date='2024:07:19 14:03:22'):
    e=Image.Exif();e[274]=o;e[271]='SecretPhone';g=e.get_ifd(0x8825);g[1]='N';g[2]=(48.0,51.0,24.0);g[3]='E';g[4]=(2.0,21.0,3.0)
    if date:e.get_ifd(0x8769)[36867]=date
    return e
make(4032,3024,(120,170,220),(60,110,60)).save(out+'/wide.jpg',quality=92,exif=exif())
make(4032,3024,(200,150,90),(70,50,40)).transpose(Image.ROTATE_90).save(out+'/sideways.jpg',quality=92,exif=exif(6,'2019:12:02 09:00:00'))
make(4032,3024,(200,120,160),(80,40,90)).save(out+'/upright.jpg',quality=92,exif=exif(6,None))   # stored lying down, really upright
make(6000,1200,(150,190,200),(90,110,80)).save(out+'/panorama.jpg',quality=90)
make(1000,750,(9,90,90),(9,9,9)).save(out+'/small.jpg')
make(2600,1800,(220,210,180),(90,120,140)).save(out+'/drawing.png')
b=io.BytesIO();make(3000,2000,(90,90,140),(20,20,40)).save(b,'JPEG',quality=90,exif=exif());open(out+'/motion.jpg','wb').write(b.getvalue()+b'\0\0\0\x18ftypmp42HIDDENVIDEO'*3000)
open(out+'/clip.mp4','wb').write(b'\0\0\0\x18ftypmp42'+b'0'*4000);open(out+'/broken.jpg','wb').write(b.getvalue()[:200]+b'junk'*500)
make(4032,3024,(100,140,190),(190,150,90)).save(out+'/for-heic.jpg',quality=92,exif=exif(1,'2023:05:06 10:00:00'))
