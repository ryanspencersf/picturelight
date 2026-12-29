# Picturelight

*A picture light is the small lamp above a painting.*

A different Home screen for LG televisions. Press Home, and instead of rows of advertising you get a painting, the sky outside, or what you had on last, with your apps and devices along the bottom. When the TV is left alone, the picture stays.

There are no ads, no account and nothing to pay. It goes on without rooting the TV, and it can be taken off again.

**This is early.** It has run on one television. Read [what is not proven](#what-is-not-proven) before you put it on yours.

## The themes

**Salon.** Pictures behind, apps in color. Paintings and photographs from museums, NASA and Wikimedia Commons, chosen so that two alike rarely follow each other.

![Salon: Monet's Impression, Sunrise with a row of apps](docs/pictures/salon.jpg)

**Sfumato.** The picture first. The apps rise as it softens.

![Sfumato: a spiral galaxy with app names over it](docs/pictures/sfumato.jpg)

**Plain Air.** The sky outside, right now: the real Sun, Moon, planets, stars and weather over your own town, or over Yosemite, Cape Town, Mount Fuji and others.

![Plain Air: evening light over Yosemite Valley](docs/pictures/plain-air.jpg)

**Encore.** Back to what you had on last.

![Encore: the app opened last, with earlier ones below it](docs/pictures/encore.jpg)

**Almanac.** Where today sits in the year.

![Almanac: a line about the season over the curve of the year](docs/pictures/almanac.jpg)

**Edo.** One of six Hiroshige prints, chosen by your weather and the hour.

![Edo: a woodblock print beside the apps](docs/pictures/edo.jpg)

**Luna.** Tonight’s Moon, lit as it is right now.

![Luna: the Moon as it is tonight, with the apps](docs/pictures/luna.jpg)

**Terra.** Earth, with day and night where they really are and your town in view.

![Terra: the Earth, with the apps](docs/pictures/terra.jpg)

**Tondo.** A clock made of today’s sky.

![Tondo: a round clock in the colors of the sky](docs/pictures/tondo.jpg)

**Folio.** What is in flower or ripe now, from old botanical plates.

![Folio: a botanical plate, with the apps](docs/pictures/folio.jpg)

**Cabinet.** The useful things, each in its own tile.

![Cabinet: tiles for the time, the weather and the apps](docs/pictures/cabinet.jpg)

**Album** is for your own photos, and appears once you have added some.

The pictures above come from the code in this repository, run against a pretend TV. Apps show their names here because company logos are not part of this project; see [Logos](#logos).

## Try it now, without a TV

You need [Node](https://nodejs.org) 22 or later. There is nothing else to install.

```sh
node serve.js          # then open http://localhost:4173
```

Arrows move, Enter opens, holding Enter lets you move or hide an app, and Esc goes back. No real app opens.

## What it runs on

Tried on **one TV: an LG OLED G1 from 2021, with webOS 6**. Other sets from 2021 or later should be able to run it, but nobody has checked. [Which televisions](COMPATIBILITY.md) says what we expect from each year, and [Televisions people have tried](docs/TELEVISIONS.md) is where your result belongs.

## Put it on your TV

LG lets people add their own apps with something it calls **Developer Mode**. It is free and needs an LG account.

**Developer Mode runs out.** People report about 1,000 hours, or six weeks. When it ends, LG removes Picturelight and its own Home comes back. To keep it, open LG's Developer Mode app every few weeks and choose Extend. Nothing in this project can do that for you, and LG could change the rules.

There are two ways, both described in [docs/INSTALL.md](docs/INSTALL.md):

- **The setup app for Mac**, which goes one step at a time and can undo everything. You build it yourself for now. It passes its tests against a pretend TV and **has not yet been used on a real one**.
- **By hand**, with a terminal. This is how the one TV got it.

To get LG's Home back at any moment, **press Home three times quickly**.

## What it sends, and to whom

The apps, photos and settings on your TV stay there. To draw the sky and the pictures, the TV asks:

| Who | For what | What they see |
|---|---|---|
| [Open-Meteo](https://open-meteo.com) | Weather, finding a town, the height of the hills around it | Your town's position to about a mile, or the postal code set on the TV |
| [MET Norway](https://api.met.no) | Weather, when Open-Meteo does not answer | The same position |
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
- The tests on Linux, until they have run there once.

## Logos

The streaming services' logos are their owners' trademarks, so they are not in this repository. Apps show their names, set in type.

`node tools/get-logos.js` fetches the logos for your own TV and keeps them out of git. The next build uses them. To go back, delete `tv-src/brand-marks.json`, or build with `NO_LOGOS=1`.

## Thanks

The Home button works because of [Clean Your TV](https://github.com/Razdva122/clean-your-tv-lg-webos) by Razdva122 and contributors. Our helper is a changed copy of theirs. They have not endorsed this project, so please bring problems with this copy here and not to them.

Everything else we stand on is in [CREDITS.md](CREDITS.md).

## License

[MIT](LICENSE) for this project's own work. Borrowed parts keep their own licenses, listed in [CREDITS.md](CREDITS.md).

Not made or approved by LG. LG and webOS are trademarks of LG Electronics. All other names belong to their owners.
