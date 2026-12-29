# Picturelight

*A picture light is the small lamp above a painting.*

A different home screen for LG televisions. Press Home, and instead of rows of advertising you get a painting, the sky outside, or what you had on last, with your apps and devices along the bottom. When the TV is left alone, the picture stays.

There are no ads, no account and nothing to pay. It goes on without rooting the TV, and it can be taken off again.

**[Try all twelve themes in your browser](https://rnspencer.com/picturelight/themes/?theme=pleinair)** · [The website](https://rnspencer.com/picturelight/) · [Install](#install)

![Plain Air: sunset over the Golden Gate, with a row of apps](docs/pictures/plain-air.jpg)

## Install

**This is early, and the download is for people who want to help test it.** It has run on one television, an LG G1 from 2021. The setup app has passed its tests on a pretend TV, and nobody has used it on a real one yet. Read [what is not proven](#what-is-not-proven) first.

You need an LG TV from 2021 or later (webOS 6 or newer), a Mac on the same home network, and a free LG account.

1. **On the TV,** get LG's app **Developer Mode** from its store and sign in with an account from [LG's developer site](https://webostv.developer.lge.com/). Turn on **Dev Mode Status**. The TV restarts.
2. **On the TV,** open Developer Mode again and turn on **Key Server**. Leave the six characters on the screen.
3. **On the Mac,** download **[Picturelight-Setup.zip](https://github.com/ryanspencersf/picturelight/releases/latest)** and open it. The first time, macOS stops it: go to System Settings, Privacy & Security, and press **Open Anyway**.
4. Follow the app. It finds the TV, shows what it found, and asks before it changes anything.
5. Press Home.

[The same steps with pictures](https://rnspencer.com/picturelight/guide.html) · [Without a Mac, or by hand](docs/INSTALL.md#by-hand)

**Every four weeks, extend it.** Developer Mode runs out after about 1,000 hours, or six weeks. When it does, LG removes Picturelight and its own Home comes back. Open Developer Mode and choose Extend before then. Nothing in this project can do that for you, and LG could change the rules.

**To go back,** press Home three times quickly, and LG's Home answers until you next turn the TV on. The setup app takes everything off for good.

## The themes

**Salon.** Pictures behind, apps in color. Paintings and photographs from museums, NASA and Wikimedia Commons, chosen so that two alike rarely follow each other.

![Salon: The Ninth Wave by Ivan Aivazovsky, with two rows of colored apps](docs/pictures/salon.jpg)

**Sfumato.** The picture first. The apps rise as it softens.

![Sfumato: three rows of apps over The Monk by the Sea, softened](docs/pictures/sfumato.jpg)

**Plain Air.** The sky outside, right now: the real Sun, Moon, planets, stars and weather over your own town, or over Yosemite, Cape Town, Mount Fuji and others.

**Encore.** Back to what you had on last.

![Encore: the last app that was on, over the ones before it](docs/pictures/encore.jpg)

**Almanac.** Where today sits in the year.

![Almanac: one sentence over the year drawn as a hill of light](docs/pictures/almanac.jpg)

**Edo.** One of six Hiroshige prints, chosen by your weather and the hour.

![Edo: kites over a street in Edo, with a list of apps on green](docs/pictures/edo.jpg)

**Luna.** Tonight’s Moon, lit as it is right now.

![Luna: a crescent Moon, with a list of apps in the dark beside it](docs/pictures/luna.jpg)

**Terra.** Earth with its real clouds, night crossing it, and your town as a light. Left alone, the last day of weather passes over it.

![Terra: Earth with evening crossing America, and a list of apps](docs/pictures/terra.jpg)

**Tondo.** A clock made of today’s sky.

![Tondo: the time inside a ring of today’s sky](docs/pictures/tondo.jpg)

**Folio.** What is in flower or ripe now, from old botanical plates.

![Folio: a pomegranate over a white page of apps](docs/pictures/folio.jpg)

**Cabinet.** The useful things, each in its own tile.

![Cabinet: a painting, the time, the hours ahead, the Moon and the apps in tiles](docs/pictures/cabinet.jpg)

**Album** is for your own photos, and appears once you have added some.

These are the real themes. The apps in the pictures are invented: company logos are not part of this project, and your TV can have them; see [Logos](#logos).

## Run the simulator on your computer

You need [Node](https://nodejs.org) 22 or later. There is nothing else to install.

```sh
git clone https://github.com/ryanspencersf/picturelight.git
cd picturelight
node serve.js          # then open http://localhost:4173
```

Arrows move, Enter opens, holding Enter lets you move or hide an app, and Esc goes back. No real app opens.

## What it runs on

Tried on **one TV: an LG OLED G1 from 2021, with webOS 6**. Other sets from 2021 or later should be able to run it, but nobody has checked. [Which televisions](COMPATIBILITY.md) says what we expect from each year, and [Televisions people have tried](docs/TELEVISIONS.md) is where your result belongs.

## What it sends, and to whom

The apps, photos and settings on your TV stay there. To draw the sky and the pictures, the TV asks:

| Who | For what | What they see |
|---|---|---|
| [Open-Meteo](https://open-meteo.com) | Weather, finding a town, the height of the hills around it | Your town's position to about a mile, or the postal code set on the TV |
| [MET Norway](https://api.met.no) | Weather, when Open-Meteo does not answer | The same position |
| [NASA GIBS](https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api) | The clouds over Earth, in Terra | Which hours, and your internet address |
| [GeoJS](https://www.geojs.io) | A first guess at your town, if the TV has no postal code | Your internet address |
| [Wikimedia Commons](https://commons.wikimedia.org) | The pictures | Which picture, and your internet address |

The first time, it works out your town without asking. You can change it in the settings, under Place. Philips Hue lights and Spotify are used only if you connect them yourself.

Developer Mode itself opens a door: while it is on, anyone on your home network can look at, and control, the apps that you added this way.

## Build and test

You need Node 22, Python 3 with Pillow (`pip install pillow`), and Google Chrome. This has been used on a Mac.

```sh
python3 build-home.py out com.local.galleryhome 1.0.0 "Picturelight"    # the finished Home, in out/
python3 build-package.py out picturelight.ipk                           # a package a TV can install
checks/all.sh                                                           # every test that needs no TV, about five minutes
```

## Where things are

| Folder | What it holds |
|---|---|
| `design/` | **The themes**, and everything they share. Plain scripts that know nothing about LG. [How to add a place](design/make-place/README.md) |
| `tv-src/` | **The TV layer**: apps, devices, the live picture, the remote. Also lights and Spotify |
| `helper-src/` | **The helper** that hears the Home button: our changes to Clean Your TV's |
| `setup/` | **The setup app** for Mac |
| `checks/` | **Tests**, the pretend TV, and the checks for words and private things |
| `tools/` | Installing by hand, preparing your photos, connecting lights and Spotify |
| `docs/` | [How it works](docs/HOW-IT-WORKS.md), [installing](docs/INSTALL.md), [making a theme](docs/THEMES.md) |
| `album/`, `own-helper/`, `lights/` | Not in Home yet: photos sent from a phone, a helper of our own, and lamps that follow the picture |

## What is not proven

- Every TV but one, and every version of webOS but 6.
- The setup app on a real TV.
- Weeks of use without a hiccup. It has been on its one TV for days.
- The effect on long films and heavy games. Home stays loaded in the background, and that takes memory.
- Infrared remotes and other brands' remotes. LG's pointer remote is the one that was used.
- The parts marked "not in Home yet" above, which have only met a pretend TV.

## Logos

The streaming services' logos are their owners' trademarks, so they are not in this repository. Apps show their names, set in type.

`node tools/get-logos.js` fetches the logos for your own TV and keeps them out of git. The next build uses them. To go back, delete `tv-src/brand-marks.json`, or build with `NO_LOGOS=1`.

## Thanks

The Home button works because of [Clean Your TV](https://github.com/Razdva122/clean-your-tv-lg-webos) by Razdva122 and contributors. Our helper is a changed copy of theirs. They have not endorsed this project, so please bring problems with this copy here and not to them.

Everything else we stand on is in [CREDITS.md](CREDITS.md).

## License

[MIT](LICENSE) for this project's own work. Borrowed parts keep their own licenses, listed in [CREDITS.md](CREDITS.md).

Not made or approved by LG. LG and webOS are trademarks of LG Electronics. All other names belong to their owners.
