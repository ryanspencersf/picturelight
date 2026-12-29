#!/usr/bin/env python3
"""Fill an empty folder with the public copy of a private working project.   usage: make.py <project> <this public copy> <empty folder> [--with-logos]

The project is read with `git archive HEAD` and nothing else, so files that were never committed cannot get in. Only the parts
named below are taken. A new part of the project is left out, and said so, until someone adds its name here."""
import io, json, os, re, shutil, subprocess, sys, tarfile

REV = os.environ.get('REV') or 'HEAD' # one commit from start to end, even if the project moves on meanwhile
args = [a for a in sys.argv[1:] if not a.startswith('--')]; LOGOS = '--with-logos' in sys.argv
if len(args) != 3: sys.exit(__doc__)
SRC, PUB, OUT = map(os.path.abspath, args)
if os.path.exists(OUT) and os.listdir(OUT): sys.exit(OUT + ' is not empty.')
os.makedirs(OUT, exist_ok=True)

# What is taken, and what inside it stays behind: earlier designs, icons copied from a television, measurements of one person's TV.
TAKE = ['design', 'tv-src', 'helper-src', 'own-helper', 'album', 'lights', 'setup', 'checks', 'tools', 'tv-app/icon.png',
        'COMPATIBILITY.md', 'build-home.py', 'build-package.py', 'release.sh', 'serve.js', 'removed.json', 'CHANGELOG.md']
LEAVE = ['design/original', 'design/clock', 'design/directions.html', 'design/icons', 'design/earlier', 'design/new', 'tv-src/old',
         'lights/before-and-after.png', 'checks/perf-log.jsonl']
KNOWN = ['.gitignore', 'QUALITY.md', 'ROADMAP.md', 'native.fast.js', 'native.gallery.js', 'native.original.js', 'tv-app', 'upstream', 'site']
# Written for the public copy. These live here, not in the project, and are kept as they are.
OURS = ['helper-src/LICENSE.txt', 'README.md', 'LICENSE', 'CREDITS.md', 'ROADMAP.md', 'CONTRIBUTING.md', 'CODE_OF_CONDUCT.md', 'SECURITY.md', '.gitignore', '.github', 'docs',
        'checks/private.js', 'checks/all.sh', 'tools/publish.sh', 'tools/publish', 'tools/get-helper.sh', 'tools/get-logos.js', 'tools/pictures.sh', 'tools/tv.example.conf']
within = lambda f, parts: any(f == p or f.startswith(p + '/') for p in parts)

left = set()
with tarfile.open(fileobj=io.BytesIO(subprocess.check_output(['git', '-C', SRC, 'archive', REV]))) as t:
    for m in t.getmembers():
        if not m.isfile(): continue
        if within(m.name, OURS): left.add(m.name + ' (the public copy has its own)'); continue
        if within(m.name, TAKE) and not within(m.name, LEAVE):
            p = os.path.join(OUT, m.name); os.makedirs(os.path.dirname(p), exist_ok=True)
            open(p, 'wb').write(t.extractfile(m).read()); os.chmod(p, 0o755 if m.mode & 0o100 else 0o644)
        elif not within(m.name, LEAVE + KNOWN): left.add(m.name.split('/')[0])
for f in sorted(left): print('  left out: ' + f)
for f in OURS:
    a, b = os.path.join(PUB, f), os.path.join(OUT, f)
    if os.path.isdir(a): shutil.copytree(a, b, ignore=shutil.ignore_patterns('.DS_Store', '__pycache__'))
    elif os.path.exists(a): os.makedirs(os.path.dirname(b), exist_ok=True); shutil.copy(a, b)
    else: sys.exit('Missing from the public copy: ' + f)

text = lambda f: open(os.path.join(OUT, f), encoding='utf8').read()
def write(f, s): open(os.path.join(OUT, f), 'w', encoding='utf8').write(s)
def put(f, old, new):
    """Exactly once. If the project has made the same change itself, there is nothing to do; anything else stops here."""
    s = text(f)
    if new in s: return
    if s.count(old) != 1: sys.exit('%s has changed: look at this edit in tools/publish/make.py again:\n  %s' % (f, old[:160]))
    write(f, s.replace(old, new))

# The names of someone's own photos, and addresses on a real home network, become made-up ones.
write('removed.json', json.dumps([x for x in json.loads(text('removed.json')) if not x.startswith('own-')], indent=1, ensure_ascii=False) + '\n')
def moved(s):
    # Neighbors stay neighbors, since a test may depend on it, but nothing says where they were.
    blocks = []
    def one(m):
        n = int(m.group(1))
        if n in (0, 1, 49) or n >= 96: return m.group(0)
        if n // 4 not in blocks: blocks.append(n // 4)
        return '192.168.%d.%s' % (100 + 4 * blocks.index(n // 4) + n % 4, m.group(2))
    return re.sub(r'\b192\.168\.(\d{1,3})\.(\d{1,3})\b', one, s)
for r, _, fs in os.walk(OUT):
    for f in fs:
        p = os.path.relpath(os.path.join(r, f), OUT)
        if within(p, OURS) or not re.search(r'\.(js|py|sh|md|html|css|json|swift|txt|c)$', f): continue
        s = text(p); n = re.sub(r'\bown-[0-9a-f]{10}\b', 'own-0123456789', s)
        n = moved(n)
        n = re.sub(r'\b(?:Design|TV|Site|Setup|Photo|Lights) session\b', 'project', n)
        n = re.sub(r'by way of [\w-]+\.com', 'by way of an earlier project of the author', n)
        n = re.sub(r'(comes |, )from (?!github)[\w-]+\.com \((js/[\w.]+)\)', r'\1from an earlier project of the author (\2)', n)
        if n != s: write(p, n)

# Small changes that make the copy work for anyone. They are in edits.py.
exec(open(os.path.join(PUB, 'tools/publish/edits.py'), encoding='utf8').read())

if not LOGOS:
    # Companies' logos stay out: only the marks this project drew itself. tools/get-logos.js fetches the others for one's own TV.
    m = json.loads(text('tv-src/marks.json')); own = [i for i, a in enumerate(m['apps']) if a['id'].startswith('com.webos.')]
    if len(own) != 2: sys.exit('tv-src/marks.json has changed: which of its marks are our own drawings?')
    write('tv-src/marks.json', json.dumps({k: [m[k][i] for i in own] for k in ('apps', 'symbols')}, separators=(',', ':')))
    put('design/logos.js', "    if(app.draw){", "    // Company logos are not part of this project. Add ?logos to the address to have them fetched for a look.\n    if(app.src&&!/[?&]logos\\b/.test(location.search))return;\n    if(app.draw){")
# The fonts travel with their license, as it asks, also inside every package.
os.makedirs(OUT + '/tv-src/fonts/licenses')
for f in os.listdir(OUT + '/setup/licenses'):
    if f.endswith('-OFL.txt'): shutil.copy(OUT + '/setup/licenses/' + f, OUT + '/tv-src/fonts/licenses/' + f)
print('  copied', sum(len(f) for _, _, f in os.walk(OUT)), 'files from', subprocess.check_output(['git', '-C', SRC, 'rev-parse', '--short', REV], text=True).strip())
