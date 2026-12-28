# Gallery Home Setup: plan

One small Mac app that puts Gallery Home on an LG television, one screen at a time, and takes it off again.

## Technology: a Mac app in Swift, with its screens as local web pages

| Choice | Why, or why not |
|---|---|
| **Swift app, screens in WebKit (chosen)** | Opens with a double-click. Nothing else to install: macOS already has `ssh` and `ssh-keygen`, which are what the hand scripts use. About 5 MB. No open port on the Mac. The screens are plain HTML, so a Windows version could keep them. |
| A local page opened in the browser | Needs a small server and an open port that other pages could try to reach, and Python or Node, which a normal Mac does not have. |
| Electron or Tauri | Runs on Windows too, but 100 MB or more, or a second toolchain, for a window with twelve screens. |
| A `.command` file | Opens a terminal, which is what this is meant to avoid. |

## Parts

- `SetupKit`: finding the TV, the key, the commands, and the order of the steps. No windows, no words.
- `screens/`: what the person sees. All words are in `words.js`.
- `PretendTV`: a television made of real parts on this Mac: a real SSH server, a key server, an answer to the network
  search, and a shell with the TV's commands. The setup app runs against it unchanged, except for the address and ports.
- `packages/build.py`: makes the two packages from the last commit, so private, uncommitted files cannot get in.

## Order

Find the TV, Developer Mode, passphrase, check, install Home, install the helper, connect the helper on the TV,
press Home, reminder, town (optional), done. Home goes first because it changes nothing by itself: until the helper runs, LG's Home
button works as before, so stopping anywhere before that leaves the TV as it was.

Every step can be repeated. Before each install it asks the TV what is there, so "Carry on" after a dropped connection
does only what is left.

## Room left for: family photos in Album (not built)

An optional last step, after the town and before the done screen, and again from "Welcome back". It can be skipped,
and done any day later. Setup is complete without it, and the public package carries no photos.

Where it goes: every way out of the town question sends the one action `done` (`Flow.act`), so the step fits there without
moving anything before it. `Television.run` already sends a file to the TV with progress and survives a dropped line.
The way photos are handed over is being defined in `album/`; nothing here should be written before that is tested.

What setup needs from it:
- Photos kept outside Home's own app folder, or an update of Home may throw them away.
- One known place, so that undo can remove them and say so. Until then undo knows nothing about photos.
- Their size, so that the check for free space can be honest.
- Album present in the public Home without photos. Today `build-home.py` adds `album.js` only when there are photos.

## Later: an iPhone version (the owner's idea, 28 December 2026; not started)

Wait until the Mac app has worked on a real TV, signing is settled, and adding photos to Album from a phone is finished.

Why: setup would need no computer, and the person is already standing at the TV with the phone in hand.
What carries over: the order of the steps, the words, the screens (they need a narrow layout), and the two packages.
What does not: iOS cannot run the Mac's `ssh` and `ssh-keygen`, so both need a library that handles the TV's older RSA
keys. Searching the network the way the Mac app does needs Apple's permission for multicast; typing the address does not.
Find out first: whether App Review accepts an app that puts software on a TV through LG's Developer Mode. Sharing it at
all, even through TestFlight, needs a paid Apple Developer account.
Not a reason for it: photos. The Album work already does that from any phone by scanning a code, with no app.
