# Making a theme

A theme is one script and one stylesheet in `design/`. It draws the page. The apps, the remote, opening, settings, pictures and weather are there already.

The shortest complete one is `design/salon.js`, about 25 lines. Copy it and `salon.css`, then:

1. Give it an id of its own: `H.directions.yours={...}`.
2. Add it to the list at the top of `design/themes.js`: `{id:'yours',name:'Yours',line:'What it is, in a few words'}`.
3. Add the script and the stylesheet to `design/index.html`, beside the others.
4. Run `node serve.js` and open `http://localhost:4173/?theme=yours`.
5. Run `checks/all.sh`. Most tests go through every theme, so yours is tested too.

## What a good one does

- The picture or the idea comes first, and the apps second.
- It can be read from a sofa: large type, few words, no labels that say what is plain to see.
- It moves with opacity and transform only.
- The first picture is there within a second, with nothing fetched from the internet to draw it.
- It also looks right with no weather, no internet, one app, or forty.

## Holding one back

A theme named in `tv-src/held-themes.json` shows in the browser and in the test copy, and stays out of the real Home.

## A new place for Plain Air

That needs one line and half a minute of measuring: [design/make-place/README.md](../design/make-place/README.md).
