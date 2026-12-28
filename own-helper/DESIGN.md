# Our own Home helper

Status: written and tested on a Mac with a fake TV. Nothing here has run on a TV.
Upstream means "Clean Your TV", https://github.com/Razdva122/clean-your-tv-lg-webos,
read at commit `29d76e9` and as the packaged helper 0.11.22.

## Decision

Write our own controller. Keep upstream's MIT relay, unchanged except for the package id,
with its license and visible credit (`NOTICE.txt`).

## How the Home button is taken without root

1. The helper is a `native` app, so webOS runs its program directly. It runs as an
   unprivileged user in LG's developer sandbox.
2. The relay looks through `/dev/input/event0` to `31` for two devices by name.
   `LGE M-RCU - Builtin [0]` is the Magic Remote as it arrives. `Builtin [1]` is a second
   device with identical capabilities. The relay checks that they match.
3. It takes exclusive use of `[0]` with the Linux call `EVIOCGRAB`. webOS then stops
   receiving keys from it.
4. It copies every event to `[1]`, which webOS also reads. Writing to an input device
   makes the kernel treat the event as real input. Only Home (code 773) is held back and
   reported as `HOME`.

What this relies on:

- Read access to `[0]` and read-write access to `[1]`, inside the sandbox. Linux needs no
  further privilege for the grab or the write. **LG's device permissions are the whole key.**
  No entry in the app's `requiredACG` list covers it. If firmware tightens those
  permissions or renames the devices, this method stops working and LG's Home returns.
- We infer the exact user, group and file modes from upstream's code working. We have not
  read them on this TV. Record `id` and `ls -l /dev/input` from inside the helper.
- Developer Mode staying active, because it keeps the app installed and runnable.
- `application.launcher` to open apps, and `activity.operation` for the power-on start.

The grab ends when the relay's file closes, including when it is killed. This is the main
safety property: a dead relay means a working LG Home. A relay that hangs while holding
the remote is the dangerous case, so each side watches the other (see Failures).

The standard infrared remote (`LGE RCU`) is only watched, not taken. On it LG's Home opens
as usual. We ignore its `IRHOME` message for now.

## What upstream's helper does

| Part | For us | Why |
| --- | --- | --- |
| `relay` (native) | Needed | Takes Home, forwards everything else, detects three presses, releases on faults |
| `detach` (native) | Needed, rewritten | One copy at a time, survives the launching app. Ours is `native/start.c` |
| `resume` (native) | Not needed | Test tool: wakes a controller that was frozen on purpose |
| `pair-screen` (native) | Not needed at first | Draws a picture during pairing. LG's own prompt is enough. A nicer first run could use Home |
| Open Home on a press | Needed | |
| Load Home hidden | Needed | Our addition. Home closes when an app opens, and a cold load takes seconds |
| App list to Home | Needed | Our addition. Home may not read it itself |
| Which app is in front, `opened` message | Needed | Read through LG's remote-control connection (SSAP), which needs one pairing |
| Screensaver answer | Needed | Our addition. No pairing needed |
| Power-on service, wake handling | Needed | |
| Return to our Home after an app closes | Needed | You have this today; without it LG Home would appear |
| Stop files `blocked`, `watchdog` | Needed | Written by the relay as well |
| Infrared Home, with its retries | Needed later | For TVs used with a standard remote |
| `fullhome` window stream, two-window layouts | Needed later | Other webOS versions |
| Presentation context, sessions, handoff, `ribbon` | Not needed | Upstream's overlay Home and its companion service |
| Request files between Home and helper | Not needed | Our Home gets everything in launch messages |
| Browser and player pause before Home | Not needed | Our Home does not do this today |
| Bundled screensaver, its settings and media | Not needed | Ours is Home itself |
| Stop generations, 1,230 lines of storage checks | Not needed | For setup and update tools racing with the helper. The relay keeps its own part, harmlessly |
| Diagnostics, icons as data, HDMI names, old Node | Not needed | Home has its own artwork and reads inputs itself |

## Three routes

| | Credited fork | Our controller, their relay | All new |
| --- | --- | --- | --- |
| Work | Least now. About 9,000 lines of JavaScript to carry, much of it unused | About 740 lines with `start.c`, plus TV testing | The same, plus about 700 lines of C |
| Upkeep | Large merges; upstream changes daily | Watch 6 small files | All ours |
| Risk to Home button | Lowest today, though its stop-for-good behaviour would need fixing | Low in the relay, moderate in new controller timing | Highest. Stuck keys, unplugging, clock changes and hangs must be learned again |
| Owed by license | Copyright and license text in every copy | The same, for the relay files | Nothing for code truly written fresh. Having read theirs, keep the notice anyway |
| Owed by courtesy | Clear "modified fork" label, own name and id, list of changes | Visible credit in the README and package, link, and "not endorsed" | Credit for the method |

In every route: use our own name, id and artwork, send users to our issue tracker, and
offer useful fixes back. Upstream's LICENSE names Gathin and OmkarK97, not RazDva122, who
wrote the relay. Keep that text exact and credit the authors separately, as in `NOTICE.txt`.

We found no strong reason against the middle route.

## Processes

```
webOS power-on -> service (tick every 30 s) -> start -> controller (Node) <-> relay (native)
                                                          |-> Luna: launch, screensaver
                                                          |-> SSAP: front app, power, app list
                                                          `-> 127.0.0.1:9998: is Home loaded?
```

`start` takes a kernel lock, detaches and becomes Node. `controller.js` makes every
decision and has no TV access. `tv.js`, `ssap.js` and `state.js` do the outside work.

Relay states: `down` -> `starting` -> `ready`, with `waiting` while no remote is connected.
Home opens only in `ready`.

### Messages

| From, to | Message |
| --- | --- |
| Controller to relay | `P` every 0.4 s, `Q` leave, `D` let Home through, `E` take Home again |
| Relay to controller | `P`, `READY`, `INPUT_WAIT`, `HOME`, `EXIT n` (`EXIT 27` is three presses) |
| Helper to Home (launch parameters) | `reason, over, under, apps`; `preload, apps`; `saver, over, under`; `opened` |
| Home to helper | Page title `opening:<app id>` |

`reason` is `home`, `start`, `startup`, `wake` or `return`. No change to Home is needed.

## Failures

| What happens | Result |
| --- | --- |
| Home refuses to open, for example `-102 app is locked` during an update | LG Home answers that press. Ours retries after 2, 4, 8, 16 and 30 s while no app is in front. The helper never stops for this |
| LG Home will not open either | Home key passes straight to webOS for a minute |
| Relay crashes or goes silent for 2.5 s | Killed, held keys released, restarted. Three restarts in ten minutes, then LG keeps the button |
| Relay reports a real fault, or keys cannot be released | Stop. LG keeps the button |
| Controller hangs for 2 s | The relay lets go by itself, then the controller restarts it |
| Controller dies | The relay lets go at once and writes `blocked`. LG Home until the helper is opened |
| Three presses in two seconds | Relay lets go. We wait for a pending Home, close it, open LG Home, turn off power-on start |
| Screensaver launch fails or takes over 1.5 s | LG's screensaver runs. A late Home is closed, unless Home was opened since |
| SSAP lost or not paired | Home key and screensaver still work. No preload, handover or wake |
| Page list unavailable | No preload. Unknown never counts as "closed" |
| Damaged key or settings | Set aside, defaults used. No pairing question appears unasked |
| Stop file cannot be read | Power-on start stays off |
| Second copy | `start` refuses it. If it gets through, the relay's own lock does, and it changes nothing |
| Upstream's helper also running | The relay cannot take the remote, so ours stops |

A deliberate stop survives power-off. Opening the helper's tile turns it back on.

## Install, switch, uninstall

Not built yet: the package needs Zig, `ws` 7.5.10 (MIT, supports Node 8, its license stays
in the package), an icon and a writable `state` folder in both parts.

1. Get upstream's six relay files at a fixed commit. Run `native/build.sh`, and keep a
   checksum of each file and the resulting program.
2. Install beside upstream's helper without opening ours. Nothing starts by itself.
3. Stop upstream's helper with three presses. Check that LG Home works.
4. Open ours. Accept LG's pairing question once.
5. To go back: three presses, then open upstream's helper. Keep it installed until ours is
   trusted. Never run both.
6. To uninstall: three presses first. That cancels the power-on schedule. Then remove it.

When updating Home, no helper change or stop is needed.

## Other TVs

- Device names and the pair layout differ. If the pair is absent, the relay waits and LG
  Home is untouched. If it does not match, the helper stops.
- webOS 22 and later may use another LG Home id or allow different calls. Both ids are known
  here, but the richer window stream is not.
- Node differs by version. This code needs 8 or later, so webOS 6 and up; older sets do not fit.
- Home closing for each app is a webOS 6 finding. Elsewhere the check finds Home loaded and
  does nothing.
- Release for webOS 6 first. Say plainly which models were tested.

## Known differences from today

- Infrared Home opens LG Home.
- After power-on or wake we ask once, and do not fight if LG Home takes the screen back.
- After a controller crash the helper stays off until opened. Upstream does the same.

## To prove on the TV before switching

1. The rebuilt relay finds, takes and releases the remote. All keys, pointer, wheel and
   held volume still work, and no key sticks.
2. LG Home returns after each of: three presses, relay killed, controller killed, and
   controller frozen. Do this first, with SSH open.
3. Normal power-off does not leave a `blocked` file, which would prevent the next start.
   The relay writes one when told to quit, so watch this closely.
4. Cold boot, standby and Quick Start each give exactly one start and one Home. `/tmp`
   and the boot id behave as `service/boot.js` expects.
5. Pairing works with our four read permissions. Upstream asks for more, so power state or
   the app list may be refused.
6. Updating Home while pressing the button gives LG Home, then ours, without a stop.
7. LG Home reported underneath our popup does not cause a repeated opening.
8. Opening LG Home and closing ours are allowed from the new package id.
9. webOS never reopens the helper by itself after a stop. Opening it clears the stop.
10. A week of daily use, including long playback and low memory, with upstream's helper ready.
