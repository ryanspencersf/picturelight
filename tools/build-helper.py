# Rebuild the helper package from the original, replacing named app files.
import sys,tarfile,gzip,io,hashlib,os
src,out,edits=sys.argv[1],sys.argv[2],sys.argv[3:]
b=open(src,'rb').read();p=8;m=[]
while p+60<=len(b):
    h=b[p:p+60];z=int(h[48:58]);m.append([h,b[p+60:p+60+z]]);p+=60+z+(z&1)
new={'com.local.nativehome/'+os.path.basename(e):open(e,'rb').read() for e in edits};done=set()
for r in m:
    if not r[0].startswith(b'data.tar.gz'):continue
    i=tarfile.open(fileobj=io.BytesIO(gzip.decompress(r[1])));o=io.BytesIO();t=tarfile.open(fileobj=o,mode='w',format=i.format if hasattr(i,'format') else tarfile.GNU_FORMAT)
    t.format=tarfile.GNU_FORMAT
    for x in i.getmembers():
        d=i.extractfile(x).read() if x.isfile() else None
        for k,v in new.items():
            if x.name.endswith('applications/'+k): d=v;x.size=len(v);done.add(k)
        t.addfile(x,io.BytesIO(d) if d is not None else None)
    t.close();r[1]=gzip.compress(o.getvalue(),9,mtime=0);r[0]=r[0][:48]+str(len(r[1])).ljust(10).encode()+r[0][58:]
assert done==set(new),(done,set(new))
o=b'!<arch>\n'
for h,d in m:o+=h+d+(b'\n' if len(d)&1 else b'')
open(out,'wb').write(o);print(out,hashlib.sha256(o).hexdigest())
