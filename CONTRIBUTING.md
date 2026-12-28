# Helping

Thank you. Three kinds of help matter most, in this order.

## 1. Tell us about your TV

Put it on, use it for a day, and [open an issue](../../issues/new/choose) with the model and the webOS version, whether it worked or not. That fills in [the table](docs/TELEVISIONS.md), which is the thing this project lacks most.

## 2. Report a fault

Say what you pressed, what you expected and what happened. A photo of the screen helps. Please leave out your TV's address and serial number.

## 3. Change something

1. For anything larger than a fix, open an issue first, so that nobody works in vain.
2. Make the change. If it fixes a fault, add a test for it in `checks/test-home.js` first.
3. Run `checks/all.sh`. The same checks run on every pull request.
4. Say in the pull request what you tried it on: a real TV, or only the pretend one.

What to know about the code:

- **It runs on an old browser.** webOS 6 has Chrome 79. There is no `?.`, `??`, flexbox `gap`, `inset` or `aspect-ratio`. `checks/lint.js` looks for these.
- **Themes know nothing about LG.** Everything about the TV is in `tv-src/`.
- **Only opacity and transform move.** Anything else stutters on a TV.
- **Never leave the person stuck.** Every opening ends with the app, or with a message.
- **Change as little as possible in `helper-src/`.** It is someone else's program. If a fix would help them too, offer it to Clean Your TV first.
- **American English**, plain words. `checks/words.js` reads what people read.
- **Nothing private, and no logos.** `checks/private.js` looks for addresses, keys and photos.
- Use only pictures, type and data that anyone may use, and add them to [CREDITS.md](CREDITS.md).

What you contribute comes under this project's [license](LICENSE). By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md).
