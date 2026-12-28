# How sharp the sharpest part of each picture is, at the size the TV shows it. usage: sharp.py <folder> ; low is soft.
# Only the best tenth of the frame counts, so a blurred background is not held against a photo with a crisp subject.
import sys,os,numpy as np
from PIL import Image
def sharpness(p):
    a=np.asarray(Image.open(p).convert('L').resize((3840,round(3840*(lambda s:s[1]/s[0])(Image.open(p).size)))) if Image.open(p).width!=3840 else Image.open(p).convert('L')).astype(np.float32)
    l=np.abs(4*a[1:-1,1:-1]-a[:-2,1:-1]-a[2:,1:-1]-a[1:-1,:-2]-a[1:-1,2:]);h,w=(l.shape[0]//60)*60,(l.shape[1]//60)*60
    b=l[:h,:w].reshape(h//60,60,w//60,60).transpose(0,2,1,3).reshape(-1,3600);c=a[1:h+1,1:w+1].reshape(h//60,60,w//60,60).transpose(0,2,1,3).reshape(-1,3600).std(1)
    return float(np.percentile(b.mean(1)/(c+6),93)),float(np.percentile(b.mean(1),93))
if __name__=='__main__':
    r=sorted((sharpness(sys.argv[1]+'/'+f)+(f,) for f in os.listdir(sys.argv[1]) if f.lower().endswith('.jpg')))
    for x in r:print('%.3f %6.2f %s'%x)
