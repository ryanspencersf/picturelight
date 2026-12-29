# Credits and licenses

This project's own work is under the [MIT License](LICENSE). What others made keeps its own terms, below. A copy of this file goes into every built Home.

## Code

| What | Whose | License | Where |
|---|---|---|---|
| Home Helper 0.11.22, changed | [Clean Your TV](https://github.com/Razdva122/clean-your-tv-lg-webos), by Razdva122 and contributors. Copyright (c) 2026 Gathin, (c) 2026 OmkarK97 | MIT | `helper-src/`, with [its license](helper-src/LICENSE.txt) |
| Babel's small helper functions | Copyright (c) 2014-present Sebastian McKenzie and other contributors | MIT | Inside `helper-src/native.js`; [license](helper-src/LICENSE.txt) |

The finished helper package is made from Clean Your TV's own, which `tools/get-helper.sh` fetches from its release page. That package also holds [ws](https://github.com/websockets/ws) 8.21.0 and 6.2.4, async-limiter, [core-js](https://github.com/zloirock/core-js), safe-buffer and Babel helpers. All are MIT, their license files are in the package, and our build leaves them there. None of them is in this repository.

`own-helper/` holds a second helper, written here after studying Clean Your TV's. It is not used yet. When built, it needs their relay and `ws`; see [its notice](own-helper/NOTICE.txt).

Learned from, with nothing copied: [Couch TV](https://github.com/Seagey/couch-tv) (MIT) and [LG's webOS command line tools](https://github.com/webos-tools/cli) (Apache 2.0).

## Type

EB Garamond, Figtree, Geist, Hanken Grotesk, Instrument Serif, Jost, Newsreader, Shippori Mincho and Spline Sans Mono, by their Project Authors, under the SIL Open Font License 1.1. The files are compressed web versions, otherwise unchanged as far as we know. Each license is in `tv-src/fonts/licenses/` and travels with the fonts into every built Home, and into the setup app.

## Pictures

Home asks Wikimedia Commons for its pictures while it runs. They are marked there as public domain or CC0, and [the full list](design/credits.html), with a link to each, opens in a browser. The same goes for the four paintings in `setup/screens/art/`, by Monet, Bierstadt, Friedrich and Aivazovsky, the one on the setup app's icon, and those in `docs/pictures/`.

Six themes bring their own pictures, in `design/art/`, all from works in the public domain:

- **Edo:** six of the *Hundred Famous Views of Edo* by Utagawa Hiroshige, 1857 and 1858, most from the National Diet Library of Japan, through Wikimedia Commons.
- **Folio:** twelve plates from Pierre-Joseph Redouté's *Choix des plus belles fleurs*, one from Duhamel's *Traité des arbres et arbustes* and one from Michaux's *North American Sylva*.
- **Luna:** drawn from NASA's maps of the Moon.
- **Terra:** NASA's Blue Marble and Black Marble. Its clouds come from NOAA's GOES East and GOES West satellites, through NASA's GIBS, while it runs.

Nobody has checked each statement on Commons, or the law of each country. NASA's pictures are free to use, and NASA endorses nothing here.

## The sky, the land and the weather

- **Weather and town search:** [Weather data by Open-Meteo.com](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Rounded, and turned into words and drawings. Names and positions of towns come from [GeoNames](https://www.geonames.org/), CC BY 4.0. The heights around your town are from the Copernicus DEM, by way of Open-Meteo. **The free service is for non-commercial use only.**
- **Second weather service:** [MET Norway](https://api.met.no/), CC BY 4.0. Rounded and put into words.
- **First guess at a town:** [GeoJS](https://www.geojs.io/), which uses MaxMind's GeoLite data.
- **The skylines in `design/places.js`:** measured from [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) by Mapzen. The sources that this set of places draws on are the U.S. Geological Survey (3DEP, SRTM and GMTED2010) and the U.S. National Oceanic and Atmospheric Administration (ETOPO1). A new place in Austria, Australia, Canada, Europe, Mexico, New Zealand, Norway or the United Kingdom may need another line from that list.
- **Stars:** Yale Bright Star Catalog, 5th revised edition, Hoffleit and Warren. **Planets:** approximate elements from NASA's Jet Propulsion Laboratory.

## Names and logos

App and device names, and the colors behind them, are here only so that people recognize their apps. They belong to their owners, none of whom has endorsed this. No streaming service's logo is in this repository. The marks for the apps that come with the TV are our own drawings.

LG and webOS are trademarks of LG Electronics. Philips Hue and Spotify belong to their owners.
