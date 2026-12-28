# Make a place for Plain Air

Plain Air paints the real sky over a real spot. A place is one line in `places.js`: where you stand, which way you
look, and the true skyline from there. This guide is written so that a person or a coding agent can add one without
knowing the rest of the code.

## The look, in five rules

1. **The sky is the subject.** The land is a low, distant line under it. Nothing stands taller than about six degrees,
   roughly a fifth of the way from the horizon to the top. The horizon is always at 77% of the height.
2. **One thing makes it that place.** A skyline, a bridge, one mountain. If you need two, choose.
3. **Far away and in one tone.** Landmarks are flat shapes in the color of the haze. No outlines, no texture, no detail
   that could not be seen from there. New York is the example to match.
4. **True.** Real positions, real heights, real directions. The Sun must set where it really sets.
5. **Quiet at night.** A few warm lights. Snow is only as bright as the Moon makes it.

## Steps

1. **Choose where to stand.** Usually across water, or on open ground 5 to 20 km from the landmark, with it to one side
   of the middle. Never use someone's home address: a known viewpoint is better, and this file is public.
2. **Measure it** (about half a minute; needs Python 3 and `pip install pillow`):

   ```bash
   python3 make_place.py "Lisbon" 38.681 -9.177 --tz Europe/Lisbon --facing 350 --half 34 --land dry --dim 4.2
   ```

   `--mark NAME LAT LON` names the landmark and faces it. `--water FROM TO` marks a lake or river, which the tool cannot
   see because it lies above sea level. `python3 make_place.py --help` lists the rest.
3. **Paste the line** it prints into the list in `places.js`. The order there is the order in the menu.
4. **Look at it.** Run `node serve.js` in the project folder and open
   `http://localhost:4173/?theme=pleinair&place=Lisbon`. In the panel, set time to "choose" and run the hour through a
   whole day. Look at noon, sunset, and night, then with weather set to fog.
5. **Adjust.** Then run the checks: `python3 build-home.py out com.local.gallerylab 0.0.0 Test && node checks/lint.js out && node checks/test-home.js out`

## What can be adjusted

| field | meaning |
|---|---|
| `view`, `half` | the direction faced, and half the width of the view, in degrees. A smaller `half` brings the landmark closer |
| `rise` | how much of the land's true height is kept. Lower it until the sky has the screen |
| `far`, `mid`, `near` | the skyline beyond 11 km, from 3.5 to 11 km, and nearer: one number for each degree from north, in twentieths of a degree. Measured; do not edit by hand |
| `sea` | 360 digits, 1 where the view is over water |
| `open` | 1 when the view ends at the far shore, with nothing in front |
| `land` | the color of the land in the cool months and in the warm ones. Dark and gray; the light does the rest |
| `trees` | 0 to 1, how thickly the near ridges are wooded |
| `snow`, `summer` | `"far"` puts snow on the farthest ridge; `summer` gives the months without it, such as `[7,9]` |
| `dim` | the faintest star seen through the city's light. Also puts lights along the shore. Leave it out in the country |
| `marks` | the name of a set in `landmarks.js` |

## Buildings and bridges

The elevation data knows hills, not buildings. Add those to `landmarks.js` as a named set, and give the place that name
in `marks`:

```js
lisbon:{towers:[[38.7000,-9.1800,110,28,'flat']],
        bridges:[{ends:[[38.6939,-9.1772],[38.6847,-9.1758]],tower:190,deck:70,wide:22,side:.48,sag:.9,paint:'#a8402f'}]}
```

Those numbers show the form. Look up the real ones; do not guess them.

- A tower is latitude, longitude, height to the roof, width, top, and the height of the spire if it has one. Tops:
  `flat`, `taper`, `slant`, `steps`, `crown`, `point`, `jenga`. Heights and widths are in meters.
- A bridge has the two tower positions, the heights of the towers and the road, and `side`, the length of a side span
  as a share of the main one. `shore:true` draws a headland where the road leaves the near side.
- Twenty or thirty of the tallest buildings are enough. They read as the city; the hundredth does not help.

## Before it is done

- At noon, sunset, night and in fog it is recognizable, and still mostly sky.
- Nothing floats: every bridge ends on land and every building stands on the shore.
- The words at the lower left and the clock can be read over it.
- The name is one people use, in English. No private address appears anywhere.
