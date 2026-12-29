#!/usr/bin/env python3
"""Is anything private in the packages, and would the search notice?   usage: packages/test_build.py <folder with packages>"""
import json, os, sys
folder = os.path.abspath(sys.argv.pop(1)); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build
A = build.APPS + build.HOME + '/'
for what, name, data in (('a photo', 'photos/2.jpg', b'\xff\xd8'), ('a photo in the place of a theme\'s picture', 'art/luna/moon-00.webp', b'\xff\xd8'), ('a photo name', 'home.js', b'x="own-0123456789"'), ('an address', 'home.js', b'"192.168.103.7"'), ('a key', 'home.js', b'-----BEGIN RSA PRIVATE KEY-----'), ('the place file', 'home-place.js', b''), ('a folder', 'home.js', b'/Users/someone/x'), *[('the owner\'s place', 'home.js', w.encode()) for w in build.private_words()[:1]]):
    try: build.search([(A + name, 0o644, data)], 'a test')
    except SystemExit: print('  ok   notices', what)
    else: sys.exit('  FAIL lets through ' + what)
m = json.load(open(folder + '/manifest.json'))
for k in ('home', 'helper'):
    files, _ = build.unpack(build.read(folder + '/' + m[k]['file'])); build.search(files, k); names = [n for n, _, _ in files]
    assert not any('photos/' in n for n in names); print('  ok  ', k, 'holds nothing private,', len(files), 'files')
root = build.APPS + build.HELPER + '/'; have = {n: (mode, d) for n, mode, d in files}
assert b'Copyright (c) 2026 Gathin' in have[root + 'LICENSE-Clean-Your-TV.txt'][1] and b'Razdva122' in have[root + 'PICTURELIGHT.txt'][1]
orig = {n: (mode, d) for n, mode, d in build.unpack(build.read(build.BASE))[0]}
for p in ('relay', 'detach', 'resume', 'pair-screen'): assert have[root + p] == orig[root + p] and have[root + p][0] & 0o111, p
print('  ok   the helper carries its license and credit, and its programs are untouched')
