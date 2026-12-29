# Picturelight Setup

A small Mac app that puts Picturelight on an LG TV, one step at a time, and takes it off again. Why it is built this way: [PLAN.md](PLAN.md).

## Open it

    ./build.sh

makes two apps in `build/`:

- **Picturelight Setup Practice** has a pretend TV beside it. Click through everything here, including what goes wrong. It can reach nothing but this Mac, and forgets everything when it closes.
- **Picturelight Setup** is the real one. It touches the network only after Start, and changes a TV only after "Put Picturelight on this TV".

`./test.sh` runs every step, failure and undo against the pretend TV, and presses the real buttons in the real pages (about five minutes; pictures of each screen land in `.build/shots`).

Building needs Xcode, and `home-helper-0.11.22-original.ipk` in the folder above. The finished app needs macOS 12 or later and nothing else.

## What it keeps

In `~/Library/Application Support/Picturelight Setup`, open only to the person's own account: the TV's address, name and identity, the key that opens its Developer Mode, and the town if one was given. "Forget this TV" and a finished undo delete the folder. The passphrase is used once in memory and never written. There is no log.

"Tell someone what happened" writes one text file, shows all of it first, and saves it only where the person says. Nothing is sent. What may go in is a short list in `Report.swift`: versions, model, firmware, free space, pages and problems, LG's own remote names, and the helper's known events. Names, town, addresses, key, passphrase, serial number and which apps were open stay out, and the text is searched once more before it is shown.

## The town

Asked near the end and easy to skip. One question to Open-Meteo's place search for each press of Search; the practice app and the tests use a pretend answer and never call it. What Home does with a town was read from `design/town.js` and `design/weather.js`: Open-Meteo for weather and heights, Norway's weather institute when that fails, and geojs.io for a guess when nobody has said. If any of that changes, the words on this screen must too. The town reaches Home as a launch parameter, `town`; Home takes each one once and sends nothing back, so the app says so only when the TV accepted the launch and this app's own Home is on it.

## Before it goes to another person

1. **It has never touched a television.** The list is below.
2. **Signing.** Unsigned, macOS refuses it after a download until the person goes to System Settings, Privacy & Security, Open Anyway. Signing and notarizing needs an Apple Developer account. Permission to use the local network may also be asked again after each new unsigned build.
3. The name, the icon (a stand-in) and the app's id, `home.gallery.setup`.

## Unproven until a real TV is used

On the owner's TV this app replaces their Home with the public one, which has no Album theme and no home place. Their own release goes back with `release.sh` and `tools/install.sh` afterward.

- **The helper on a TV that has never been paired.** The G1 it was made on had Clean Your TV first. The order here (its own "Pair with this TV" screen, then LG's question, then it starts by itself) is read from its code.
- What the helper writes if Home covers that screen. The app offers to show it again after 40 seconds of silence.
- Finding the TV, and the Local Network question on macOS, from an unsigned app.
- Fetching the key: port 9991 and `/webos_rsa` are from LG's own open-source command line tools.
- The model and version questions, and the free-space line, as a Developer Mode app's user sees them.
- Removing an app. Installing uses the commands of `tools/install.sh`, which work today; removing uses LG's matching call.
- Whether LG's Home comes back at once after an undo, without a restart, and whether the TV keeps the helper's pairing after it is gone.
- Every model but OLED65G1PUA, and every webOS but 6. Older than 5 is refused. The table is `COMPATIBILITY.md`.
- **webOS 5, such as the OLED77GXPUA.** The whole flow and the undo pass against a pretend GX with old SSH algorithms and no `sha256sum`, both guesses made to be on the safe side. No code in Home's package was found that Chrome 68 cannot read. Whether Home draws well there, and whether the helper takes the remote, only that TV can tell.
- Whether that TV keeps the helper's last words after a restart. The app compares them with how long the TV has been on.
- The words LG uses on its screens, which change between years.

After three quick presses of Home the helper stays off, and nothing on the TV turns it on again. The done screen sends people back to this app for that. A line in Picturelight's own settings would be better.

## Credit

- **Clean Your TV** by Razdva122 and contributors, MIT, Copyright (c) 2026 Gathin and OmkarK97. The helper package is a changed copy; `packages/helper-notice.txt` lists the changes. License and credit are in the package, in the app, and on its Credits screen.
- **Couch TV** (github.com/Seagey/couch-tv), MIT. No code, words or pictures were copied. Learned from it: macOS hides a refused Local Network permission behind "No route to host"; newer LGs refuse port 3000 and answer on 3001; which year each webOS number belongs to; that Key Server is off again after an update or restart; that a pretend TV should be able to refuse, sleep and drop; the ids of other Home button helpers.
- **LG's webOS CLI** (github.com/webos-tools/cli), Apache 2.0. Read for the key's address and the install, remove and list calls. No code copied.
- Paintings: Monet, Bierstadt, Friedrich, Aivazovsky, public domain, from Wikimedia Commons. Type: SIL Open Font License, in `licenses/`.
