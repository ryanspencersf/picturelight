#!/usr/bin/env python3
"""Make the two packages people get, from the last commit.   usage: packages/build.py <out folder>

Home comes from `git archive`, so photos, home-place.js and anything unfinished cannot get in: they are not in a commit.
The helper is Clean Your TV's, with this project's changes from helper-src/, its license, and a note of what changed.
Nothing outside the out folder is written. Every file is then searched for private things, and one hit stops the build."""
import gzip, hashlib, io, json, os, re, shutil, subprocess, sys, tarfile, tempfile

HERE = os.path.dirname(os.path.abspath(__file__)); SETUP = os.path.dirname(HERE); REPO = os.path.dirname(SETUP); OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ''
BASE = REPO + '/home-helper-0.11.22-original.ipk'
BASE_SHA = '63a153de59a27766772767e107dcd9e1825f9ad81028fb1a6a4f8a1a5b6abde3'
APPS = 'usr/palm/applications/'; HOME = 'com.local.galleryhome'; HELPER = 'com.local.nativehome'
sha = lambda b: hashlib.sha256(b).hexdigest(); md5 = lambda b: hashlib.md5(b).hexdigest()
read = lambda p: open(p, 'rb').read()

def unpack(ipk):
    """The files of a package: [(name, mode, data)], and its control text."""
    parts, at = {}, 8
    while at + 60 <= len(ipk):
        n = ipk[at:at + 16].decode().strip().rstrip('/'); size = int(ipk[at + 48:at + 58]); parts[n] = ipk[at + 60:at + 60 + size]; at += 60 + size + (size & 1)
    files = []
    with tarfile.open(fileobj=io.BytesIO(gzip.decompress(parts['data.tar.gz']))) as t:
        for m in t.getmembers():
            if m.isfile(): files.append((m.name.lstrip('./'), m.mode, t.extractfile(m).read()))
            else: assert m.isdir(), 'unexpected entry in the helper: ' + m.name
    with tarfile.open(fileobj=io.BytesIO(gzip.decompress(parts['control.tar.gz']))) as t:
        control = next(t.extractfile(m).read() for m in t.getmembers() if m.isfile() and m.name.endswith('control'))
    return files, control

def pack(files, control):
    def tgz(entries):
        b = io.BytesIO(); dirs = set()
        with tarfile.open(fileobj=b, mode='w', format=tarfile.GNU_FORMAT) as t:
            for name, mode, data in entries:
                parts = name.split('/')[:-1]
                for n in range(1, len(parts) + 1):
                    d = '/'.join(parts[:n])
                    if d not in dirs: dirs.add(d); x = tarfile.TarInfo(d); x.type = tarfile.DIRTYPE; x.mode = 0o755; t.addfile(x)
                x = tarfile.TarInfo(name); x.size = len(data); x.mode = mode; t.addfile(x, io.BytesIO(data))
        return gzip.compress(b.getvalue(), 9, mtime=0)
    out = b'!<arch>\n'
    for n, d in ((b'debian-binary', b'2.0\n'), (b'control.tar.gz', tgz([('control', 0o644, control)])), (b'data.tar.gz', tgz(files))):
        out += n.ljust(16) + b'0'.ljust(12) + b'0'.ljust(6) + b'0'.ljust(6) + b'100644'.ljust(8) + str(len(d)).encode().ljust(10) + b'`\n' + d + (b'\n' if len(d) & 1 else b'')
    return out

def private_words():
    """The owner's place names, read only so that they can be looked for."""
    try: t = open(REPO + '/design/home-place.js', encoding='utf8').read()
    except OSError: return []
    names = re.findall(r'''(?:name|town|place|city|label)["']?\s*:\s*["']([^"']{4,})["']''', t)
    return sorted({p.strip() for n in names for p in [n] + n.split(',') if len(p.strip()) > 3})

def theme_art():
    """What the themes draw with, byte for byte as it was committed. A picture by the same name that is anything else is not let through."""
    a = subprocess.check_output(['git', '-C', REPO, 'archive', 'HEAD', *['design/art/' + k for k in ('edo', 'folio', 'luna', 'terra')]])
    with tarfile.open(fileobj=io.BytesIO(a)) as t: return {(APPS + HOME + m.name[len('design'):], sha(t.extractfile(m).read())) for m in t.getmembers() if m.isfile()}

def search(files, what):
    words = private_words(); art = theme_art(); bad = []
    for name, _, data in files:
        if (name, sha(data)) in art: continue
        low = name.lower()
        if 'home-place' in low or '/photos/' in low or re.search(r'\.(jpe?g|heic|dng|tiff?|webp)$', low): bad.append(name + ': a photograph or a place')
        if low.endswith(('.bmp', '.woff2', '.png')) or b'\0' in data[:4000]: continue
        t = data.decode('utf8', 'replace')
        for why, rx in (('one of the owner\'s photos', r'own-[0-9a-f]{6,}'), ('a home address', r'\b192\.168\.\d+\.\d+\b'), ('a folder on this Mac', r'/Users/\w+'), ('a key', r'BEGIN (?:RSA |OPENSSH )?PRIVATE|client-key["\']?\s*:\s*["\'][0-9a-f]{16}|refresh_token["\']?\s*:\s*["\'][\w-]{20}')):
            m = re.search(rx, t)
            if m: bad.append('%s: %s' % (name, why))
        if any(re.search(r'\b' + re.escape(w) + r'\b', t) for w in words): bad.append(name + ': the owner\'s place')
    if bad: sys.exit('NOT BUILT. Private things in ' + what + ':\n  ' + '\n  '.join(bad))

def describe(files, ipk, name, app, proof, version):
    body = next(d for n, _, d in files if n == APPS + app + '/' + proof)
    open(OUT + '/' + name, 'wb').write(ipk)
    return dict(id=app, file=name, version=version, sha256=sha(ipk), md5=md5(ipk), proof=proof, proofSHA256=sha(body), proofMD5=md5(body), kilobytes=sum(len(d) + 4096 for _, _, d in files) // 1024)

def main():
    shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
    rev = subprocess.check_output(['git', '-C', REPO, 'rev-parse', '--short', 'HEAD'], text=True).strip()
    with tempfile.TemporaryDirectory() as snap:
        tarfile.open(fileobj=io.BytesIO(subprocess.check_output(['git', '-C', REPO, 'archive', 'HEAD']))).extractall(snap)
        for p in ('photos', 'my-photos', 'design/home-place.js'): assert not os.path.exists(snap + '/' + p), p + ' is in the last commit'
        # The list of pictures taken out also names some of the owner's photos. Those names stay here.
        gone = snap + '/removed.json'
        if os.path.exists(gone): keep = [x for x in json.load(open(gone)) if not x.startswith('own-')]; json.dump(keep, open(gone, 'w'))
        version = (re.findall(r'\*\*(\d+\.\d+\.\d+)\*\*', open(snap + '/CHANGELOG.md').read()) or ['0.0.0'])[-1]
        subprocess.run([sys.executable, '-I', snap + '/build-home.py', 'public', HOME, version, 'Picturelight'], check=True, stdout=subprocess.DEVNULL)
        files = []
        for r, _, fs in os.walk(snap + '/public'):
            for f in sorted(fs):
                if not f.startswith('.'): files.append((APPS + HOME + '/' + os.path.relpath(os.path.join(r, f), snap + '/public'), 0o644, read(os.path.join(r, f))))
        for f in sorted(os.listdir(SETUP + '/licenses')):
            if f.endswith('-OFL.txt'): files.append((APPS + HOME + '/fonts/' + f, 0o644, read(SETUP + '/licenses/' + f)))
        files.append(('usr/palm/packages/%s/packageinfo.json' % HOME, 0o644, json.dumps({'id': HOME, 'version': version, 'app': HOME}).encode()))
        search(files, 'Home')
        # The setup app says that Home has the town, so this Home must be one that takes it.
        if not any(n.endswith('/home.js') and b'gallery-home-town-given' in d for n, _, d in files): sys.exit('NOT BUILT. This Home does not take a town from setup.')
        lint = subprocess.run(['node', snap + '/checks/lint.js', snap + '/public'], capture_output=True, text=True) if shutil.which('node') else None
        if lint and lint.returncode: sys.exit('NOT BUILT. ' + lint.stdout)
        home = pack(files, ('Package: %s\nVersion: %s\nArchitecture: all\nMaintainer: Picturelight\nDescription: Picturelight\n' % (HOME, version)).encode())
        a = describe(files, home, 'gallery-home.ipk', HOME, 'home.js', version)

        base = read(BASE)
        if sha(base) != BASE_SHA: sys.exit('NOT BUILT. The original helper is not the one this was written for.')
        files, control = unpack(base); ours = {f: read(snap + '/helper-src/' + f) for f in os.listdir(snap + '/helper-src') if f.endswith('.js')}; root = APPS + HELPER + '/'; done = set(); out = []
        # Two files still send the person to Clean Your TV's own Home, which is not here: after pairing, and from the helper's tile.
        point = {'open-pair-screen.js': "launch('com.gathin.tvhome'", 'helper-entry.js': "id: 'com.gathin.tvhome'"}
        for name, mode, data in files:
            f = name[len(root):] if name.startswith(root) else ''
            if f in ours: data = ours[f]; done.add(f)
            if f in point:
                t = data.decode(); assert t.count(point[f]) == 1, f; data = t.replace(point[f], point[f].replace('com.gathin.tvhome', HOME)).encode(); done.add(f)
            out.append((name, mode, data))
        assert done == set(ours) | set(point), set(ours) ^ done
        out.append((root + 'LICENSE-Clean-Your-TV.txt', 0o644, read(SETUP + '/licenses/clean-your-tv-LICENSE.txt')))
        out.append((root + 'PICTURELIGHT.txt', 0o644, read(HERE + '/helper-notice.txt')))
        search(out, 'the helper')
        b = describe(out, pack(out, control), 'home-helper.ipk', HELPER, 'native.js', json.loads(next(d for n, _, d in out if n == root + 'appinfo.json'))['version'])
    json.dump(dict(home=a, helper=b, builtFrom=rev), open(OUT + '/manifest.json', 'w'), indent=1)
    print('packages from', rev, '·', *['%s %s, %d KB on the TV' % (x['file'], x['version'], x['kilobytes']) for x in (a, b)], sep='\n  ')

if __name__ == '__main__':
    if not OUT: sys.exit(__doc__)
    main()
