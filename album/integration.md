# Joining Album's photos to Home and the Helper

These edits are exact and each `Find` occurs once. `node album/checks/joined.js <empty folder>` makes a copy of the
project, applies them, and builds it, so they are tested as written. Nothing outside `album/` has been changed.

## New files

Copy, or leave in `album/` and let the builds read them from there, as below:

- Home: `album/home/album-photos.js`, `album/home/album.js` (replaces `tv-src/album.js`), `album/home/qr.js`
- Helper: `album/helper/album.js`, `album-door.js`, `album-store.js`, `album-phone.html`

The helper package is then built with the four helper files named after `native.js`:

    python3 tools/build-helper.py <original.ipk> <new.ipk> helper-src/... album/helper/album.js album/helper/album-door.js album/helper/album-store.js album/helper/album-phone.html

Install the new Home and the new helper together, or Home first. Either works without the other: Home without the new
helper shows a painting and says photos need the Helper; the helper without the new Home only waits.

## Edits

### `build-home.py`

Album is always built in; the owner's own built-in photos still work beside it.

Find:
````
if os.path.exists(own):
    shutil.copy(T+'/album.js',O);put('<script src="keys.js"></script>','<script src="album.js"></script><script src="keys.js"></script>')
    shutil
````
Replace with:
````
for f in('album-photos.js','album.js','qr.js'):shutil.copy(h+'/album/home/'+f,O)
put('<script src="keys.js"></script>','<script src="qr.js"></script><script src="album.js"></script><script src="keys.js"></script>')
if os.path.exists(own):
    shutil
````

### `build-home.py`

The remembered photos join the library before the collection reads it.

Find:
````
'<script src="library.js"></script><script src="photos.js"></script>')
````
Replace with:
````
'<script src="library.js"></script><script src="photos.js"></script><script src="album-photos.js"></script>')
````

### `tv-src/tv-shell.js`

Home learns from the helper where the photos are.

Find:
````
TV.setApps(p.apps);TV.setRecent(p.recent);if(p.preload)return;
````
Replace with:
````
TV.setApps(p.apps);TV.setRecent(p.recent);Album.at(p.album);if(p.preload)return;
````

### `design/settings.js`

A theme may add an area of its own to Settings.

Find:
````
    areas.push({name:'Apps',note:
````
Replace with:
````
    if(Home.directions[Tune.theme].areas)areas=areas.concat(Home.directions[Tune.theme].areas());
    areas.push({name:'Apps',note:
````

### `checks/test-home.js`

This test is about photos built into the package.

Find:
````
if(THEMES.includes('album'))await test(
````
Replace with:
````
if(fs.existsSync(root+'/photos'))await test(
````

### `helper-src/native.js`

The helper starts Album's part. A fault in it can never stop the Home button.

Find:
````
var recentApps = {};
````
Replace with:
````
var album = null;
try {
  album = require('./album')({
    dir: data,
    log: log,
    awake: function () {
      return !stopping && !stopRequested && powerSettled !== false;
    }
  });
} catch (e) {
  log({
    event: 'album-unavailable',
    reason: String(e && e.message)
  });
}
var recentApps = {};
````

### `helper-src/native.js`

Home is told the photos' address with everything else.

Find:
````
  if (galleryApps) params.apps = galleryApps;
````
Replace with:
````
  if (galleryApps) params.apps = galleryApps;
  var photos = album && album.params();
  if (photos) params.album = photos;
````

### `helper-src/native.js`

While the code is on the screen, neither screensaver covers it. The door shuts by itself after 15 idle minutes.

Find:
````
      if (p.timestamp === undefined) return;
````
Replace with:
````
      if (p.timestamp === undefined) return;
      if (p.state === 'Active' && album && album.isOpen()) return answer(p.timestamp, false);
````

### `tools/build-helper.py`

Files the original package does not have are added to it.

Find:
````
    t.close();r[1]=
````
Replace with:
````
    for k in sorted(set(new)-done):
        x=tarfile.TarInfo('usr/palm/applications/'+k);x.size=len(new[k]);x.mode=0o644;t.addfile(x,io.BytesIO(new[k]));done.add(k)
    t.close();r[1]=
````

## How photos are handed over (for the setup app, or anything else)

Simplest: the setup app opens `http://<TV's address>:8420/` in the web view it already has, and gives it the folder's files
when the page asks (`runOpenPanelWith`, as in `checks/webkit.swift`). The page does the cutting, the colors and the sending,
so there is one way of doing it. The TV must be showing the code, which the person types. This also works today, without
the setup app, in any computer's browser: the page offers "Choose a whole folder" there.

If it must be done natively, the same requests are used. Every request goes to the address on the TV's screen.

| Request | Sent | Answer |
|---|---|---|
| `POST /enter` | `{"code":"ABC234"}` | `{"key":"..."}`; send it as the header `X-Album` from then on |
| `GET /state` | | `{"count","limit","room"}` |
| `POST /have` | `{"prints":["..."]}` | `{"have":[...]}`, those already on the TV |
| `POST /photo` | one line of JSON, a line break, the big JPEG, the small JPEG | `{"id","count","limit","room"}` |
| `GET /list`, `GET /photo/<id>` | | what is there, and its small picture |
| `POST /remove` | `{"ids":["..."]}` | `{"removed":n}` |

The line of JSON: `{"v":1,"big":<bytes>,"small":<bytes>,"left":<still to come>,"taken":"2024-07" or "","tone":"#7e8c8c",
"wall":"#2d3131","light":"bright|dusk|dark","lum":[4 numbers, 0 to 1],"print":"<16 to 64 hex digits, the same for the same photo>"}`.
Both pictures: sRGB, the right way up, 3840 by 2280 in shape; the big one 1280 to 3840 wide and under 6 MB, the small one 960
by 570. The facts are worked out as in `tools/photos.py`.

Refusals are `{"error":"..."}`: `wrong`, `old`, `many` for the code; `code` when a new one is needed; `full` (409),
`no-space` (507), `busy` (503, try again), `wrong-size`, `not-a-photo`, `not-whole`, `bad-facts` (422).

## To know before joining

- Photos live in the helper's own `state/album`. Whether an update of the helper keeps that folder is not proven. Until it
  is, assume an update removes the family's photos, and copy the folder aside first.
- `lights.js`, if it reads colors out of the picture, must ask for it with `crossOrigin="anonymous"`; the helper allows it.
  Better, it can use the picture's `tone`.
- `own-helper` can use the same module: `require('./album')({dir, log, awake})`, and add `params()` to what it tells Home.
