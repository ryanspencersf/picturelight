# How it works

```
remote ──> helper ──opens, with a message──> Home ──opens──> an app
           (always running)                  (a web page)
              ^                                 │
              └───── reads the page's title ────┘
```

**The helper** is Clean Your TV's, changed. A small program takes the Home key from LG's pointer remote and passes every other key on. The helper then opens Home, tells it which apps are installed, loads it again out of sight after an app opens, and lets it stand in for LG's screensaver. If it stops for any reason, LG's Home has the button again.

**Home** is one web page made of plain scripts, with no framework. `build-home.py` joins `design/` and `tv-src/` into one script and one stylesheet, so the TV reads two files and not forty.

## Opening an app

1. The theme opens it, and the tile's color fills the screen.
2. webOS agrees long before the app appears, so Home stays for now.
3. The page's title becomes `opening:<id>`. When that app is in front, the helper sees the title and tells Home, which closes.
4. If nothing opens, Home says so.

## What one TV taught us

All of this was seen on one OLED65G1PUA with webOS 6. Others may differ.

- **There is only one live picture at a time.** The TV has one video plane.
- **"Connected" does not mean there is a picture.** A sleeping device says so too. Only `com.webos.service.videooutput/getStatus`, with a width and a frame rate, can be trusted.
- **Live video has square corners.** The TV ignores masks and rounded corners over it, and the video lags behind the page when a tile moves.
- **A 4K picture takes 32 MB once it is open.** Let go of the old one.
- **webOS drops a launch parameter named `reason`.**
- **Home may not ask which apps are installed.** The helper sends the list.
- **Home closes when an app opens, and is loaded again out of sight.** Hiding it can leave the remote's keys with a page nobody sees.

## Releases to one TV

`release.sh` is the safest way to update a TV you have already set up. It builds the last commit, runs the checks, times the new version on the TV beside the old one, and installs it only if it passes. `./release.sh back` returns to the version before. It needs `control/tv.conf`; see [INSTALL.md](INSTALL.md).
