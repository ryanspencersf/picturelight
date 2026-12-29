# Putting it on a TV

It takes two packages: **Home**, the screen itself, and **the helper**, which hears the Home button and opens it. Read [what is not proven](../README.md#what-is-not-proven) first. You do this at your own risk, as with anything that LG did not make.

## Before you start: Developer Mode

1. Make a free account at [LG's developer site](https://webostv.developer.lge.com/).
2. On the TV, get the app called **Developer Mode** from LG's store, sign in, and turn on Dev Mode Status. The TV restarts.
3. Open the app again and turn on **Key Server**. Note the six characters at the bottom left; capitals matter.

**It runs out.** The line called Remain Session shows how long is left. People report about 1,000 hours; LG promises no number. When it ends, the apps you added are removed. Choose **Extend** every few weeks, and put a reminder in your calendar. Ten restarts without internet also end it. LG means this for testing apps, not for permanent use.

## The setup app, on a Mac

It finds the TV, checks it, installs both packages, and can take everything off again. It has not been used on a real TV yet, so the first few people are testing it. It needs macOS 12 or later.

1. Download `Picturelight-Setup.zip` from [the latest release](https://github.com/ryanspencersf/picturelight/releases/latest) and open it.
2. Open **Picturelight Setup**. The first time, macOS says that it does not know who made it. Go to System Settings, Privacy & Security, press **Open Anyway**, and open it again.
3. Allow it to find devices on your network when macOS asks.
4. Choose your TV, type the six characters, and follow along.

To see the whole thing without a TV, download `Picturelight-Setup-Practice.zip`. It has a pretend TV beside it and can touch nothing.

To build both yourself, with Xcode:

```sh
tools/get-helper.sh    # Clean Your TV's helper, checked to be exactly the right one
setup/build.sh         # makes two apps in setup/build/
```

## By hand

These are the commands used on the one TV so far. They need a Mac or Linux, `ssh` and `curl`.

First copy this project to your computer:

```sh
git clone https://github.com/ryanspencersf/picturelight.git
cd picturelight
```

1. Fetch the TV's key while Key Server is on, and give it the passphrase when you use it. Put your TV's address in place of `192.168.1.20`:

   ```sh
   curl -o ~/.ssh/my-tv http://192.168.1.20:9991/webos_rsa && chmod 600 ~/.ssh/my-tv
   ssh-keygen -p -f ~/.ssh/my-tv      # asks for the six characters; leave the new passphrase empty
   mkdir -p control && cp tools/tv.example.conf control/tv.conf     # then fill it in
   tools/tv "echo The TV answers"
   ```

2. Download `picturelight.ipk` and `home-helper.ipk` from [the latest release](https://github.com/ryanspencersf/picturelight/releases/latest) into a folder called `out-packages`. Or make them yourself, which needs Python 3 with Pillow, and Node:

   ```sh
   tools/get-helper.sh
   python3 setup/packages/build.py out-packages
   ```

3. Put Home on first. Until the helper runs, nothing about the Home button changes:

   ```sh
   tools/install.sh out-packages/picturelight.ipk com.local.galleryhome
   tools/install.sh out-packages/home-helper.ipk com.local.nativehome
   ```

4. On the TV, open the app **Home Helper**, press OK at "Pair with this TV", and allow what LG asks. This order, on a TV that never had Clean Your TV, is read from the code and has not been tried.
5. Open any app, then press Home.

If the TV already has Clean Your TV, this helper takes the place of its own. If it has another Home button helper, turn that one off first.

## Getting LG's Home back

- **Right now:** press Home three times quickly. The helper lets go until the TV is next turned on.
- **For good:** after those three presses, and before turning the TV off, remove both apps on the TV, the helper first, the way you remove any app. The setup app does it for you.
- **Do nothing:** when Developer Mode runs out, both are removed.

## Your own photos

`python3 tools/photos.py <folder>` prepares them, and the next build with `build-home.py` includes them. They stay in `photos/`, which git ignores. Packages made by `setup/packages/build.py` never hold photos.
