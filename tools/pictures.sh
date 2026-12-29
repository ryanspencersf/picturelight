#!/bin/bash
# The pictures in the readme, made from a build without company logos. They stand in Yosemite Valley, never where this computer is.
# usage: tools/pictures.sh      Needs the internet, for the paintings.
cd "$(dirname "$0")/.." || exit 1; T=$(mktemp -d "$PWD/out-pictures.XXXX"); trap 'rm -rf "$T"' EXIT; O=docs/pictures; mkdir -p $O
NO_LOGOS=1 python3 -I build-home.py "$(basename "$T")" com.local.galleryhome 0.0.0 "Picturelight" || exit 1
NOW=$(node -p 'Date.now()')
node checks/picture.js "$T" original $O/salon.jpg
node checks/picture.js "$T" sfumato $O/sfumato.jpg 'Home.show(3,true);new Promise(r=>setTimeout(r,6000)).then(()=>1)'
node checks/picture.js "$T" pleinair $O/plain-air.jpg 'Tune.set("weather","some clouds");Tune.set("month",6);Tune.set("hour",20);new Promise(r=>setTimeout(r,9000)).then(()=>1)'
node checks/picture.js "$T" listening $O/encore.jpg 1 "{\"recent\":[[\"netflix\",$((NOW-3000000))],[\"spotify-beehive\",$((NOW-9000000))],[\"hulu\",$((NOW-90000000))]]}"
node checks/picture.js "$T" almanac $O/almanac.jpg
for k in tondo edo folio luna terra cabinet; do node checks/picture.js "$T" $k $O/$k.jpg 'new Promise(r=>setTimeout(r,4000)).then(()=>1)'; done
