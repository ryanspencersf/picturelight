# Pack a built folder into an installable webOS package. usage: build-package.py <folder> <file.ipk>
import io,tarfile,gzip,os,json,sys
here=os.path.dirname(os.path.abspath(__file__));src=os.path.abspath(sys.argv[1]);info=json.load(open(src+'/appinfo.json'));i=info['id']
def tgz(files):
    b=io.BytesIO();t=tarfile.open(fileobj=b,mode='w',format=tarfile.GNU_FORMAT);dirs=set()
    for name,data in files:
        parts=name.split('/')[:-1]
        for n in range(1,len(parts)+1):
            d='/'.join(parts[:n])
            if d not in dirs:
                dirs.add(d);x=tarfile.TarInfo(d);x.type=tarfile.DIRTYPE;x.mode=0o755;t.addfile(x)
        x=tarfile.TarInfo(name);x.size=len(data);x.mode=0o644;t.addfile(x,io.BytesIO(data))
    t.close();return gzip.compress(b.getvalue(),9,mtime=0)
files=[]
for r,_,fs in os.walk(src):
    for f in sorted(fs):
        if f.startswith('.'):continue
        p=os.path.join(r,f);files.append(('usr/palm/applications/'+i+'/'+os.path.relpath(p,src),open(p,'rb').read()))
files.append(('usr/palm/packages/'+i+'/packageinfo.json',json.dumps({'id':i,'version':info['version'],'app':i}).encode()))
control=('Package: %s\nVersion: %s\nArchitecture: all\nMaintainer: local\nDescription: %s\n'%(i,info['version'],info['title'])).encode()
out=b'!<arch>\n'
for n,d in (('debian-binary',b'2.0\n'),('control.tar.gz',tgz([('control',control)])),('data.tar.gz',tgz(files))):
    out+=(n.ljust(16)+'0'.ljust(12)+'0'.ljust(6)+'0'.ljust(6)+'100644'.ljust(8)+str(len(d)).ljust(10)+'`\n').encode()+d+(b'\n' if len(d)&1 else b'')
o=os.path.abspath(sys.argv[2]);open(o,'wb').write(out);print(o,len(out))
