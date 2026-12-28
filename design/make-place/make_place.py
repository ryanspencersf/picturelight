#!/usr/bin/env python3
"""Measure the real skyline round any spot on Earth and write it as a place for Plain Air.

  python3 make_place.py "Mount Fuji" 35.5235 138.765 --tz Asia/Tokyo --mark "Mount Fuji" 35.3606 138.7274
  python3 make_place.py "Lisbon" 38.681 -9.177 --tz Europe/Lisbon --facing 350 --land green

It prints one line to paste into places.js. Heights come from public elevation tiles (Mapzen Terrain Tiles on AWS); no key
is needed and nothing about you is sent beyond the tiles asked for. Needs Python 3 and Pillow. See README.md for the look."""
import argparse, io, json, math, sys, time, urllib.request
from PIL import Image

EARTH = 6371.0
LAND = {  # land by cool months, land by warm months
    'green': ['#27332a', '#2b382b'], 'dry': ['#2f3b2e', '#4a4334'], 'desert': ['#43352a', '#4a392a'],
    'alpine': ['#2f3831', '#283b2c'], 'city': ['#2a3238', '#2d3738'], 'tropical': ['#26382a', '#29392a']}
tiles = {}


def tile(z, x, y):
    if (z, x, y) not in tiles:
        url = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png' % (z, x, y)
        for attempt in range(4):
            try:
                tiles[z, x, y] = Image.open(io.BytesIO(urllib.request.urlopen(url, timeout=30).read())).convert('RGB').load()
                break
            except Exception as e:
                problem = e
                time.sleep(2)
        else:
            sys.exit('Could not load an elevation tile: %s' % problem)
    return tiles[z, x, y]


def height(lat, lon, z):
    """Meters above the sea, blended between the four nearest points."""
    n, p = 2 ** z, math.radians(lat)
    fx, fy = (lon + 180) / 360 * n, (1 - math.asinh(math.tan(p)) / math.pi) / 2 * n
    x, y = int(fx), int(fy)
    u, v = (fx - x) * 256 - .5, (fy - y) * 256 - .5
    t = tile(z, x % n, y)
    i, j = max(0, min(254, int(u))), max(0, min(254, int(v)))
    p, q = max(0, min(1, u - i)), max(0, min(1, v - j))
    def at(a, b):
        r, g, b = t[a, b]
        return r * 256 + g + b / 256 - 32768
    return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q


def go(lat, lon, az, km):
    a, p, q = math.radians(az), math.radians(lat), km / EARTH
    y = math.asin(math.sin(p) * math.cos(q) + math.cos(p) * math.sin(q) * math.cos(a))
    return math.degrees(y), lon + math.degrees(math.atan2(math.sin(a) * math.sin(q) * math.cos(p), math.cos(q) - math.sin(p) * math.sin(y)))


def bearing(lat, lon, to_lat, to_lon):
    a, b, d = math.radians(lat), math.radians(to_lat), math.radians(to_lon - lon)
    return round(math.degrees(math.atan2(math.sin(d) * math.cos(b), math.cos(a) * math.sin(b) - math.sin(a) * math.cos(b) * math.cos(d))) % 360)


def main():
    o = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    o.add_argument('name'); o.add_argument('lat', type=float); o.add_argument('lon', type=float)
    o.add_argument('--tz', required=True, help='time zone, such as Europe/Lisbon')
    o.add_argument('--mark', nargs=3, metavar=('NAME', 'LAT', 'LON'), help='what the place is known for, and where it is')
    o.add_argument('--facing', type=float, help='degrees from north; the default faces the mark, or else the tallest skyline')
    o.add_argument('--half', type=float, default=42, help='half the width of the view in degrees: 32 brings a far city closer, 54 is wide')
    o.add_argument('--land', choices=sorted(LAND), default='green'); o.add_argument('--trees', type=float, default=0, help='0 to 1')
    o.add_argument('--dim', type=float, help='faintest star its city light allows: about 3.6 for a great city, 4.8 for a town; leave out in the country')
    o.add_argument('--water', nargs=2, type=int, metavar=('FROM', 'TO'), help='a lake or river lies between these bearings, clockwise. The sea is found by itself; water above sea level is not')
    a = o.parse_args()
    if not (-85 < a.lat < 85 and -180 <= a.lon <= 180): sys.exit('That is not a place on the map.')
    eye = max(0, height(a.lat, a.lon, 12)) + 4
    # Steps of five in a hundred, so no summit falls between two of them.
    steps = [.35]
    while steps[-1] < 90: steps.append(steps[-1] * 1.05)
    far, mid, near, sea = [], [], [], ''
    for az in range(360):
        best, water, looked = [-1, -1, -1], 0, 0
        for km in steps:
            h = max(0, height(*go(a.lat, a.lon, az, km), 13 if km < 5 else 12 if km < 12 else 11 if km < 30 else 9))
            angle = math.degrees(math.atan2(h - eye - (km * 1000) ** 2 / (2 * EARTH * 1000 * 1.16), km * 1000))
            band = 0 if km >= 11 else 1 if km >= 3.5 else 2
            best[band] = max(best[band], angle)
            if .6 < km < 8: looked += 1; water += h <= 1
        for line, b in zip((far, mid, near), best): line.append(round(b * 20))
        sea += '1' if water / looked > .6 else '0'
        if az % 60 == 0: print('  measured %d of 360 degrees' % az, file=sys.stderr)
    if a.water:
        first, last = a.water
        sea = ''.join('1' if (i - first) % 360 <= (last - first) % 360 else sea[i] for i in range(360))
    mark = bearing(a.lat, a.lon, float(a.mark[1]), float(a.mark[2])) if a.mark else None
    line = [max(far[i], mid[i]) for i in range(360)]
    view = a.facing if a.facing is not None else mark if mark is not None else max(range(360), key=lambda i: sum(line[(i + j) % 360] for j in range(-15, 16)))
    seen = [(int(view) + j) % 360 for j in range(-int(a.half), int(a.half) + 1)]
    tallest = max(line[i] for i in seen) / 20
    open_water = sum(sea[i] == '1' for i in seen) > len(seen) * .6
    # The sky is the subject. Whatever stands tallest is eased to about six degrees, unless it is lower already.
    place = {'name': a.name, 'lat': a.lat, 'lon': a.lon, 'high': round(eye), 'mark': a.mark[0] if a.mark else None, 'markAz': mark,
             'far': far, 'mid': mid, 'near': near, 'sea': sea, 'tz': a.tz, 'land': LAND[a.land], 'trees': a.trees,
             'view': round(view), 'half': a.half, 'rise': round(min(1, 6 / max(tallest, .1)), 2), 'town': 0, 'unit': 20}
    if a.dim: place['dim'] = a.dim
    if open_water: place['open'] = 1
    print(' ' + json.dumps(place, ensure_ascii=False, separators=(',', ':')) + ',')
    print('Faces %d degrees. Tallest in view: %.1f degrees, kept at %.0f%%. %s.' % (view, tallest, place['rise'] * 100, 'Over water' if open_water else 'Over land'), file=sys.stderr)


if __name__ == '__main__': main()
