#!/usr/bin/env python3
"""Paints the two sides of Terra's globe, by day and by night, for the television to blend by where the Sun is.
usage: tools/earth.py <side|orbit> <longitude in the middle> <day with a good sky, 2026-12-25> <out folder> [cache folder]
side is the globe beside the apps; orbit is the screen left alone, from low over the world with its edge across the sky.
The globe always hangs the same way, so all the work is done here, once, at the television's own pixels. The maps are NASA's (GIBS):
Blue Marble, Black Marble, and what the NOAA-20 satellite saw that day. All of them are in the public domain."""
import sys, os, subprocess, numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
VIEW, LON, DAY, OUT = sys.argv[1], float(sys.argv[2]), sys.argv[3], sys.argv[4]; CACHE = sys.argv[5] if len(sys.argv) > 5 else '/tmp/earth'
# The same figures as in terra.js: latitude it is seen from, radius and middle of the globe, the part of it that is seen, and points to a pixel.
LAT, R, CX, CY, X0, Y0, W, H, K = {'side': (24, 725, 340, 540, -8, -8, 1088, 1096, 2), 'orbit': (-8, 1330, 960, 1560, -8, -8, 1936, 1096, 1.5)}[VIEW]; STRIPS = 4
PX = 8192 / 180; B = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&CRS=EPSG:4326&FORMAT=image/jpeg&STYLES='
S, N = (-54, 90); os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
def fetch(layer, time, name):
    """Half the world round, in pieces that never cross the edge of the map."""
    west, parts, x = LON - 92, [], LON - 92
    while x < LON + 92 - 1e-6:
        edge = (np.floor((x + 180) / 360) + 1) * 360 - 180; e = min(LON + 92, edge, x + 92); parts.append((x, e)); x = e
    row = []
    for a, b in parts:
        a2 = (a + 180) % 360 - 180; b2 = a2 + (b - a); f = '%s/%s_%s_%g_%g_%g.jpg' % (CACHE, name, time or 'x', a2, b2, S)
        if not os.path.exists(f): subprocess.run(['curl', '-sf', '-m', '280', '-o', f, B + '&LAYERS=%s%s&BBOX=%g,%g,%g,%g&WIDTH=%d&HEIGHT=%d' % (layer, '&TIME=' + time if time else '', S, a2, N, b2, round((b - a) * PX), round((N - S) * PX))], check=True)
        row.append(np.asarray(Image.open(f).convert('RGB')))
    return np.concatenate(row, 1).astype(np.float32) / 255, west
land, west = fetch('BlueMarble_ShadedRelief_Bathymetry', '', 'land'); dark, _ = fetch('VIIRS_Black_Marble', '2016-01-01', 'dark'); seen, _ = fetch('VIIRS_NOAA20_CorrectedReflectance_TrueColor', DAY, 'seen')
D = np.pi / 180; w, h = int(W * K), int(H * K); ss = lambda a, b, v: (lambda q: q * q * (3 - 2 * q))(np.clip((v - a) / (b - a), 0, 1))
y, x = np.mgrid[0:h, 0:w].astype(np.float32); x = ((x + .5) / K + X0 - CX) / R; y = -((y + .5) / K + Y0 - CY) / R
r2 = x * x + y * y; z = np.sqrt(np.clip(1 - r2, 0, 1)); a = LAT * D; Y = y * np.cos(a) + z * np.sin(a); Z = z * np.cos(a) - y * np.sin(a)
lat = np.arcsin(np.clip(Y, -1, 1)) / D; lon = np.arctan2(x, Z) / D + LON
def look(m):
    mh, mw = m.shape[:2]; u = np.clip((lon - west) * PX - .5, 0, mw - 1.001); v = np.clip((N - lat) * PX - .5, 0, mh - 1.001); i = u.astype(int); j = v.astype(int); fu = (u - i)[..., None]; fv = (v - j)[..., None]
    return (m[j, i] * (1 - fu) + m[j, i + 1] * fu) * (1 - fv) + (m[j + 1, i] * (1 - fu) + m[j + 1, i + 1] * fu) * fv
def soft(m, q): return np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(q)), dtype=np.float32) / 255
ground, night, sky = look(land), look(dark), look(seen); del land, dark, seen
# Where the satellite had no daylight, near the pole in winter, the plain map takes over, over a wide soft edge.
missing = soft((sky.max(-1) < .02).astype(np.float32), 60); have = np.clip(1 - missing * 2.2, 0, 1)[..., None] * (1 - ss(47, 57, np.abs(lat)))[..., None]
white = sky.min(-1); gray = sky.max(-1) - white; cloud = np.clip(ss(.30, .80, white) * ss(.24, .06, gray), 0, 1)[..., None] * have
# The land: the plain map's color where it is dry and clear, a little richer than the satellite's, and a deep clean sea.
clear = sky * have + ground * .85 * (1 - have); lum = clear.mean(-1, keepdims=True); clear = np.clip(lum + (clear - lum) * 1.25, 0, 1); base = clear * .55 + ground * .62; sea = (ground[..., 2] > ground[..., 0] * 1.35)[..., None]; base = np.where(sea, ground * np.array([.55, .66, .80]) + np.array([.004, .012, .030]), base)
# Winter: snow over the northern land and ice on its seas, which is also what lies under that soft edge.
snow = ss(44, 60, lat)[..., None] * (.72 + .28 * soft(ground.mean(-1), 6)[..., None]); base = np.where(sea, base * (1 - ss(60, 74, lat)[..., None] * .8) + np.array([.62, .70, .80]) * ss(60, 74, lat)[..., None] * .8, base * (1 - snow * .82) + np.array([.74, .79, .87]) * snow * .82)
# The clouds stand above it: bright without burning out, shaded away from the light, with a soft shadow below.
c = cloud[..., 0]; thick = soft(c, 2.5); shade = np.clip((np.roll(np.roll(thick, 3, 1), 2, 0) - np.roll(np.roll(thick, -3, 1), -2, 0)) * -1.1, -.30, .22)[..., None]; under = np.roll(np.roll(soft(c, 4), 7, 1), 5, 0)[..., None]
puff = (.50 + .36 * ss(.35, .95, white)[..., None]) * (1 + shade) * np.array([.985, .995, 1.02]); day = base * (1 - .38 * under * (1 - cloud)); day = day * (1 - cloud * .93) + puff * cloud * .93
fog = ((1 - z) ** 2.2)[..., None]; day = day * (1 - .55 * fog) + np.array([.36, .56, .86]) * .55 * fog   # the air, thicker toward the edge
g = np.clip(night - np.array([.10, .10, .19]), 0, 1).max(-1) * ss(-.02, .10, night[..., 0] - night[..., 2]) * (1 - ss(58, 66, lat));   # city light is warm, moonlit snow is not
g = np.clip(.62 * g ** 1.6 + .55 * soft(g, 1.3) ** 1.25 + .50 * soft(g, 5) + .45 * soft(g, 15), 0, 1)[..., None]
lights = g * (np.array([1, .68, .36]) * (1 - g) + np.array([1, .93, .78]) * g) * 1.2
flat = ground.mean(-1, keepdims=True); dim = np.where(sea, np.array([.005, .010, .022]), np.array([.015, .019, .033]) + flat * np.array([.034, .040, .058]))
nite = dim * (1 - cloud * .7) + lights * (1 - .50 * cloud) + cloud * (1 + 1.6 * shade) * np.array([.030, .040, .064])
edge = np.clip((1 - np.sqrt(r2)) * R * K, 0, 1)[..., None]; rnd = np.random.RandomState(3)
for name, m, q in (('day', day, 90), ('night', nite, 91)):
    m = (np.clip(m * edge, 0, 1) ** (1 / 1.06) * 255 + rnd.rand(h, w, 1) * .9 * edge).clip(0, 255).astype(np.uint8); n = h // STRIPS
    for i in range(STRIPS): Image.fromarray(m[i * n:(i + 1) * n]).save('%s/%s-%d.jpg' % (OUT, name, i), quality=q, subsampling=0 if name == 'night' else 1, optimize=True)
    Image.fromarray(m).save('%s/%s-whole.png' % (CACHE, name))
print('painted', w, h, sum(os.path.getsize(OUT + '/' + f) for f in os.listdir(OUT)) // 1024, 'KB')
