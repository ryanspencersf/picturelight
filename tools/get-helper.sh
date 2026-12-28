#!/bin/bash
# Fetch the Home Helper this project changes, from Clean Your TV's own release page, and make sure it is exactly that one.
# usage: tools/get-helper.sh [another address of the same file]
cd "$(dirname "$0")/.." || exit 1; F=home-helper-0.11.22-original.ipk; SHA=63a153de59a27766772767e107dcd9e1825f9ad81028fb1a6a4f8a1a5b6abde3
URL=${1:-https://github.com/Razdva122/clean-your-tv-lg-webos/releases/download/v1.37.0/com.local.nativehome_0.11.22_arm.ipk}
same() { [ -e "$1" ] && [ "$(shasum -a 256 "$1" | cut -d' ' -f1)" = $SHA ]; }
same $F && { echo "$F is here already."; exit; }
curl -fL --proto '=https,file' -o $F.new "$URL" || { rm -f $F.new; echo "It could not be fetched."; exit 1; }
same $F.new || { rm -f $F.new; echo "That is not the package this was written for. Nothing was kept."; exit 1; }
mv $F.new $F; echo "$F is ready."
